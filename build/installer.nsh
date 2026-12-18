; Instalador de Aurora, pensado para equipos donde cmd.exe y PowerShell estan bloqueados
; y donde el usuario no es administrador.

; Siempre instalacion "solo para mi": no pide administrador ni muestra la pagina de "todos los usuarios".
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; Sustituye la comprobacion original de "app abierta" (que usa cmd/PowerShell y daba falsos avisos).
!macro customCheckAppRunning
  ; 1) Cierra Aurora si esta abierta, con la API de Windows (sin lanzar ningun programa auxiliar).
  nsProcess::_FindProcess "${APP_EXECUTABLE_FILENAME}"
  Pop $R0
  ${if} $R0 == 0
    nsProcess::_KillProcess "${APP_EXECUTABLE_FILENAME}"
    Pop $R0
    Sleep 1500
  ${endIf}
  nsProcess::_Unload

  !ifndef BUILD_UNINSTALLER
    ; 2) No ejecutar el desinstalador de la version anterior: es lo que fallaba al actualizar
    ;    ("No se puede cerrar Aurora Browser"). Los archivos se sobrescriben directamente.
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"
    !ifdef UNINSTALL_REGISTRY_KEY_2
      DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY_2}" "UninstallString"
    !endif
  !endif
!macroend
