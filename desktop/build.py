from pathlib import Path
import subprocess,sys,venv,os
root=Path(__file__).resolve().parent
if os.name!="nt":raise SystemExit("Build the Windows executable on Windows.")
venv_dir=root/".venv"
if not venv_dir.exists():venv.EnvBuilder(with_pip=True).create(venv_dir)
python=venv_dir/"Scripts"/"python.exe"
subprocess.run([str(python),"-m","pip","install","pyinstaller==6.16.0","pyautogui==0.9.54"],check=True)
subprocess.run([str(python),"-m","PyInstaller","--noconfirm","--onefile","--name","Aethi","--distpath",str(root/"dist"),"--workpath",str(root/"build"),str(root/"aethi_hub.py")],cwd=root,check=True)
print("Unsigned executable:",root/"dist"/"Aethi.exe")
