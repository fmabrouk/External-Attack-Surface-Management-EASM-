"""Local Windows protection indicators. No caller-supplied commands or targets."""
import json
import os
from pathlib import Path
import subprocess
import threading
import time

LOCK = threading.Lock()
SCRIPT = r"""
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$state = @{}
try {
    $mp = Get-CimInstance -Namespace root/Microsoft/Windows/Defender -ClassName MSFT_MpComputerStatus
    $state.defender = $mp.RealTimeProtectionEnabled
} catch {}
try {
    foreach ($profile in Get-NetFirewallProfile -PolicyStore ActiveStore) {
        if ($profile.Enabled -in @('True','False')) {
            $state[$profile.Name] = ($profile.Enabled -eq 'True')
        }
    }
} catch {}
try {
    $drive = Get-BitLockerVolume -MountPoint $env:SystemDrive
    if ($drive.ProtectionStatus -in @('On','Off')) {
        $state.bitlocker = ($drive.ProtectionStatus -eq 'On')
    }
} catch {}
try {
    $pending = (New-Object -ComObject Microsoft.Update.SystemInfo).RebootRequired
    if ($pending -is [bool]) { $state.update = -not $pending }
} catch {}
try {
    $boot = Get-ItemPropertyValue -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\SecureBoot\State' -Name UEFISecureBootEnabled
    if ($boot -in @(0,1)) { $state.boot = ($boot -eq 1) }
} catch {}
ConvertTo-Json -InputObject $state -Compress
"""

CHECKS = [
    ("defender", "Microsoft Defender · temps réel", "Active", "Inactive",
     "Vérifie quel antivirus assure la protection dans Sécurité Windows."),
    *[(key, "Pare-feu · " + label, "Activé", "Désactivé",
       "Vérifie ce profil dans Pare-feu et protection réseau.")
      for key, label in (("Public", "public"), ("Private", "privé"), ("Domain", "domaine"))],
    ("bitlocker", "BitLocker · disque système", "Protection active", "Protection inactive",
     "Consulte l’état de protection du lecteur système dans Gérer BitLocker."),
    ("boot", "Démarrage sécurisé", "Activé", "Désactivé",
     "Vérifie l’état du démarrage sécurisé dans Informations système."),
    ("update", "Windows Update", "Aucun redémarrage requis", "Redémarrage requis",
     "Consulte Windows Update et planifie le redémarrage."),
]


def report(values):
    results = []
    for key, title, yes, no, advice in CHECKS:
        value = values.get(key)
        if type(value) is not bool:
            status, label, advice = "unknown", "Indisponible", "Windows n’a pas fourni cet état."
        elif value:
            status, label, advice = "ok", yes, ""
        else:
            status, label = "review", no
        results.append(dict(title=title, status=status, label=label, advice=advice))
    return {"timestamp": int(time.time()), "checks": results}


def diagnose():
    if os.name != "nt":
        return {"error": "Le diagnostic nécessite un serveur Vigie sous Windows."}, 501
    if not LOCK.acquire(blocking=False):
        return {"error": "Un diagnostic est déjà en cours. Réessaie dans un instant."}, 409
    try:
        exe = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
        result = subprocess.run(
            [str(exe), "-NoProfile", "-NonInteractive", "-Command", SCRIPT],
            timeout=30, check=True, capture_output=True, creationflags=subprocess.CREATE_NO_WINDOW,
        )
        return report(json.loads(result.stdout)), 200
    except (OSError, ValueError, subprocess.SubprocessError):
        return {"error": "Diagnostic interrompu. Vérifie que Windows PowerShell est disponible puis réessaie."}, 503
    finally:
        LOCK.release()
