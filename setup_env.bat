@echo off
chcp 65001 >nul
title Cai dat moi truong ao (.venv) va thu vien Python

echo ========================================================
echo   TU DONG TAO VIRTUAL ENVIRONMENT (.venv) VA CAI THU VIEN
echo ========================================================
echo.

:: 1. Kiem tra Python
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [LOI] Khong tim thay Python! Vui long cai dat Python va them vao PATH.
    pause
    exit /b 1
)

:: 2. Tao moi truong ao (.venv) neu chua ton tai
if not exist ".venv" (
    echo [1/3] Dang tao moi truong ao '.venv'...
    python -m venv .venv
    if %errorlevel% neq 0 (
        echo [LOI] Khong the tao moi truong ao.
        pause
        exit /b 1
    )
    echo [OK] Da tao moi truong ao thanh cong.
) else (
    echo [1/3] Moi truong ao '.venv' da ton tai. Bo qua buoc tao moi.
)
echo.

:: 3. Kich hoat moi truong ao va cap nhat pip
echo [2/3] Dang kich hoat moi truong ao va cap nhat pip...
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
echo.

:: 4. Cai dat thu vien tu requirements.txt
if exist "requirements.txt" (
    echo [3/3] Dang cai dat cac thu vien tu requirements.txt...
    pip install -r requirements.txt
    if %errorlevel% neq 0 (
        echo [LOI] Co loi xay ra trong qua trinh cai dat thu vien!
        pause
        exit /b 1
    )
    echo.
    echo [HOAN TAT] Da cai dat tat ca thu vien thanh cong!
) else (
    echo [CANH BAO] Khong tim thay file 'requirements.txt' trong thu muc hien tai!
    echo Vui long dat file 'requirements.txt' cung thu muc voi file .bat nay va chay lai.
)

echo.
echo ========================================================
echo   De su dung moi truong ao, chay lenh: .venv\Scripts\activate
echo ========================================================
pause