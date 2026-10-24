!include "MUI2.nsh"
!include "FileFunc.nsh"

!insertmacro GetParameters
!insertmacro GetOptions

;--------------------------------
;Icon Cache Refresh Constants
  !define SHCNE_ASSOCCHANGED 0x08000000
  !define SHCNF_IDLIST 0

;--------------------------------
;General

  ;Name and file
  Name "Mundus"
  OutFile "MundusSetup.exe"

  ;Default installation folder
  InstallDir "$PROGRAMFILES64\Mundus"

  ;Get installation folder from registry if available
  InstallDirRegKey HKCU "Software\Mundus" ""

  ;Request application privileges for Windows Vista/7/8/10
  RequestExecutionLevel admin

  ;Icon
  ;!define MUI_ICON "../../apps/desktop/build/windows/icon.ico"
  ;!define MUI_UNICON "../../apps/desktop/build/windows/icon.ico"

;--------------------------------
;Version Information

  !ifndef VERSION
    !define VERSION "0.0.0"
  !endif

  VIProductVersion "${VERSION}.0"
  VIAddVersionKey "ProductName" "Mundus Addon Manager"
  VIAddVersionKey "CompanyName" "Bherville"
  VIAddVersionKey "FileDescription" "Mundus Addon Manager Setup"
  VIAddVersionKey "FileVersion" "${VERSION}.0"
  VIAddVersionKey "LegalCopyright" "© 2026 Bherville"

;--------------------------------
;Interface Settings

  !define MUI_ABORTWARNING

;--------------------------------
;Pages

  !insertmacro MUI_PAGE_WELCOME
  !insertmacro MUI_PAGE_LICENSE "../../LICENSE"
  !insertmacro MUI_PAGE_COMPONENTS
  !insertmacro MUI_PAGE_DIRECTORY
  !insertmacro MUI_PAGE_INSTFILES
  
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishShow
  !define MUI_FINISHPAGE_RUN "$INSTDIR\mundus.exe"
  !define MUI_FINISHPAGE_RUN_TEXT "Launch Mundus"
  !insertmacro MUI_PAGE_FINISH
  
  !insertmacro MUI_UNPAGE_WELCOME
  !insertmacro MUI_UNPAGE_CONFIRM
  !insertmacro MUI_UNPAGE_INSTFILES

;--------------------------------
;Languages

  !insertmacro MUI_LANGUAGE "English"

;--------------------------------
;Installer Sections

;--------------------------------
;Initialization Function (Upgrade Handler)
Function .onInit
  ; Silently close running instances before upgrading/uninstalling without popping up a console window
  nsExec::Exec 'taskkill /F /IM mundus.exe'
  Pop $0
  nsExec::Exec 'taskkill /F /IM mundus-cli.exe'
  Pop $0

  ReadRegStr $R0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus" "UninstallString"
  StrCmp $R0 "" done
  
  ; Run the previous uninstaller silently and wait for it to finish.
  ; The _?=$INSTDIR flag prevents the NSIS uninstaller from copying itself to the temp directory and returning immediately.
  ExecWait '$R0 /S _?=$INSTDIR'
  
done:
FunctionEnd

;--------------------------------
; Required Section: Setup Documents & Config
Section "Core Setup (Required)" SecCore
  SectionIn RO

  ; Core Setup Complete

  ; Set output path to the installation directory
  SetOutPath "$INSTDIR"
  
  ; Write the installation path into the registry
  WriteRegStr HKCU "Software\Mundus" "" $INSTDIR
  
  ; Write the uninstall keys for Windows
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus" "DisplayName" "Mundus"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus" "DisplayIcon" "$INSTDIR\mundus.exe"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus" "Publisher" "Bherville"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus" "DisplayVersion" "${VERSION}"
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus" "NoModify" 1
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus" "NoRepair" 1
  WriteUninstaller "uninstall.exe"
  
SectionEnd

;--------------------------------
; Desktop UI Section
Section "Mundus Desktop UI" SecUI
  
  ; Kill any running instances of mundus.exe silently without popping up a command window
  nsExec::Exec 'taskkill /F /IM mundus.exe'
  Pop $0
  
  SetOutPath "$INSTDIR"
  
  ; We use the binaries from the build directory. We assume build-windows.sh copies them or we point to them directly.
  File "/oname=mundus.exe" "..\..\apps\desktop\build\bin\mundus-windows-amd64.exe"

  ; Create Start Menu shortcuts
  CreateDirectory "$SMPROGRAMS\Mundus"
  CreateShortcut "$SMPROGRAMS\Mundus\Mundus.lnk" "$INSTDIR\mundus.exe" "" "$INSTDIR\mundus.exe" 0
  CreateShortcut "$SMPROGRAMS\Mundus\Uninstall Mundus.lnk" "$INSTDIR\uninstall.exe"

  ; Refresh Windows icon cache so Explorer shows the correct icon immediately
  System::Call 'shell32.dll::SHChangeNotify(i ${SHCNE_ASSOCCHANGED}, i ${SHCNF_IDLIST}, i 0, i 0)'
  ExecWait '"$WINDIR\System32\ie4uinit.exe" -show'

  ; Register mundus:// custom protocol scheme in Windows
  WriteRegStr HKCR "mundus" "" "URL:Mundus Protocol"
  WriteRegStr HKCR "mundus" "URL Protocol" ""
  WriteRegStr HKCR "mundus\DefaultIcon" "" "$INSTDIR\mundus.exe,0"
  WriteRegStr HKCR "mundus\shell\open\command" "" '"$INSTDIR\mundus.exe" "%1"'

SectionEnd

;--------------------------------
; CLI Section
Section "Mundus CLI" SecCLI
  
  SetOutPath "$INSTDIR"
  File "/oname=mundus-cli.exe" "..\..\apps\desktop\build\bin\mundus-cli-windows-amd64.exe"
  
SectionEnd

;--------------------------------
;Descriptions

  ;Language strings
  LangString DESC_SecCore ${LANG_ENGLISH} "Core setup including My Documents folders and base configuration."
  LangString DESC_SecUI ${LANG_ENGLISH} "The Mundus Desktop UI."
  LangString DESC_SecCLI ${LANG_ENGLISH} "The Mundus Command Line Interface."

  ;Assign language strings to sections
  !insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
    !insertmacro MUI_DESCRIPTION_TEXT ${SecCore} $(DESC_SecCore)
    !insertmacro MUI_DESCRIPTION_TEXT ${SecUI} $(DESC_SecUI)
    !insertmacro MUI_DESCRIPTION_TEXT ${SecCLI} $(DESC_SecCLI)
  !insertmacro MUI_FUNCTION_DESCRIPTION_END

;--------------------------------
;Post Installation Section

Section -Post
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus" "EstimatedSize" "$0"

  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  IfErrors +2 0
    Exec "$INSTDIR\mundus.exe"
SectionEnd

;--------------------------------
;Uninstaller Section

Function un.onInit
  ; Silently terminate any running instances before uninstalling without popping up a command window
  nsExec::Exec 'taskkill /F /IM mundus.exe'
  Pop $0
  nsExec::Exec 'taskkill /F /IM mundus-cli.exe'
  Pop $0
FunctionEnd

Section "Uninstall"

  ; Silently terminate any running instances before removing files without popping up a command window
  nsExec::Exec 'taskkill /F /IM mundus.exe'
  Pop $0
  nsExec::Exec 'taskkill /F /IM mundus-cli.exe'
  Pop $0

  ; Remove Desktop UI and CLI files
  Delete "$INSTDIR\mundus.exe"
  Delete "$INSTDIR\mundus-cli.exe"
  Delete "$INSTDIR\uninstall.exe"

  ; Remove shortcuts
  Delete "$SMPROGRAMS\Mundus\Mundus.lnk"
  Delete "$SMPROGRAMS\Mundus\Uninstall Mundus.lnk"
  RMDir "$SMPROGRAMS\Mundus"

  ; Remove installation directory
  RMDir "$INSTDIR"

  ; Remove registry keys
  DeleteRegKey HKCU "Software\Mundus"
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Mundus"
  DeleteRegKey HKCR "mundus"

SectionEnd

;--------------------------------
; Custom Finish Page Show Function
Function FinishShow
  IfFileExists "$INSTDIR\mundus.exe" done hide
hide:
  ShowWindow $mui.FinishPage.Run ${SW_HIDE}
done:
FunctionEnd
