# 📈 TradingViewFree (Python Headless Edition)

![Python](https://img.shields.io/badge/Python-3.8+-blue.svg?logo=python&logoColor=white)
![Platform](https://img.shields.io/badge/Platform-Windows-0078D6.svg?logo=windows&logoColor=white)
![Architecture](https://img.shields.io/badge/Architecture-Headless-success.svg)
![License](https://img.shields.io/badge/License-MIT-green.svg)

**TradingViewFree (Python Headless Edition)** là công cụ hỗ trợ giao dịch hoạt động thuần trên Python — **không cần giao diện desktop riêng biệt, không yêu cầu cài đặt Rust hay Visual Studio**. 

Ứng dụng sử dụng trực tiếp **TradingView Desktop** hoặc **Chrome Web** làm nền, mang đến trọn bộ công cụ vẽ clone chuẩn TradingView cùng khả năng tự động lọc hiển thị theo khung thời gian và chặn popup quảng cáo mượt mà.

---

## ✨ Tính năng nổi bật

- **🚀 Siêu nhẹ & Không cần biên dịch nặng:** Chạy hoàn toàn bằng Python thuần, triển khai nhanh chóng chỉ trong vài giây.
- **🎨 Bộ công cụ vẽ đa dạng:** Tích hợp đầy đủ các nhóm công cụ kỹ thuật như đường kẻ (`lines`), Fibonacci (`fib`), hình học (`geometry`), và công cụ đo lường giao dịch (`trading`).
- **⏱️ Tự động lọc Timeframe Visibility:** Hiển thị chính xác các nét vẽ theo từng khung thời gian mà bạn thiết lập.
- **🛡️ Chặn popup quảng cáo:** Loại bỏ các thông báo nâng cấp gói và quảng cáo gây xao nhãng trên giao diện TradingView.
- **🌐 Hỗ trợ đa ngôn ngữ:** Tích hợp sẵn giao diện **Tiếng Việt** (`vi.js`) và **Tiếng Anh** (`en.js`).
- **💾 Tự động lưu trữ dữ liệu cục bộ:** Toàn bộ hình vẽ được đồng bộ và lưu an toàn ngay trên máy tính cá nhân.

---

## 📁 Cấu trúc dự án

```text
TradingView_Ultimate/
├── assets/
│   ├── core/          # Xử lý logic cốt lõi (anchor, events, state)
│   ├── draw/          # Engine kết xuất hình vẽ và nhận diện tương tác (render, hit)
│   ├── i18n/          # Gói ngôn ngữ (en.js, vi.js)
│   ├── ui/            # Giao diện thanh công cụ, modal, style và các hình vẽ (shapes)
│   └── app.ico        # Biểu tượng ứng dụng
├── main.py            # File khởi chạy chính của chương trình
├── requirements.txt   # Danh sách thư viện Python cần thiết
├── TradingViewFree.spec # Cấu hình đóng gói file thực thi (.exe) bằng PyInstaller
└── README.md          # Tài liệu hướng dẫn sử dụng
```

---

## ⚙️ Cài đặt & Sử dụng

### 1. Cài đặt thư viện
Mở Terminal / CMD tại thư mục dự án và chạy:

```bat
pip install -r requirements.txt
```

### 2. Khởi chạy công cụ
- **Chạy bình thường (có cửa sổ console để theo dõi log):**
  ```bat
  python main.py
  ```
- **Chạy ngầm (không hiện cửa sổ đen CMD):**
  ```bat
  pythonw main.py
  ```

### 3. Đóng gói thành file `.exe` (Tùy chọn)
Dự án đã kèm sẵn file cấu hình `TradingViewFree.spec` để bạn tự build ứng dụng bằng PyInstaller:

```bat
pyinstaller TradingViewFree.spec
```

---

## 💾 Lưu trữ dữ liệu

Toàn bộ dữ liệu hình vẽ của bạn được tự động lưu trữ cục bộ tại đường dẫn:

```text
%LOCALAPPDATA%\TradingViewFree\drawings.json
```

> **Mẹo:** Bạn có thể sao lưu file `drawings.json` định kỳ hoặc chuyển sang máy tính khác để giữ nguyên toàn bộ các đường phân tích kỹ thuật của mình.