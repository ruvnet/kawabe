Unicode true
!include "MUI2.nsh"
Name "Kawabe"
OutFile "Kawabe-Setup-1.2.0.exe"
InstallDir "$LOCALAPPDATA\Programs\Kawabe"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\kawabe.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Section
  SetOutPath "$INSTDIR"
  File "kawabe.exe"
  File "WebView2Loader.dll"
  File "LICENSE-kit.txt"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\Kawabe.lnk" "$INSTDIR\kawabe.exe"
  CreateShortCut "$DESKTOP\Kawabe.lnk" "$INSTDIR\kawabe.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kawabe" "DisplayName" "Kawabe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kawabe" "DisplayVersion" "1.2.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kawabe" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  ; WebView2 comes with Windows 11 and with nearly every Windows 10; say so if it is not there
  ReadRegStr $0 HKLM "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  ReadRegStr $1 HKCU "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  StrCmp "$0$1" "" 0 +2
    MessageBox MB_OK "Kawabe needs Microsoft's WebView2 Runtime, which was not found. Get it from microsoft.com (search: WebView2 Runtime)."
SectionEnd
Section "Uninstall"
  Delete "$INSTDIR\kawabe.exe"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\LICENSE-kit.txt"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Kawabe.lnk"
  Delete "$DESKTOP\Kawabe.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kawabe"
SectionEnd
