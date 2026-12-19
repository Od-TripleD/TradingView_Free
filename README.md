# 📈 TradingViewFree

**TradingViewFree** là công cụ hỗ trợ giao dịch được xây dựng trên nền tảng Python, hoạt động trực tiếp cùng **TradingView Desktop**. Ứng dụng mang đến trọn bộ công cụ vẽ phân tích kỹ thuật đầy đủ và khả năng chặn popup quảng cáo mượt mà ngay trên màn hình làm việc của bạn.

> **Ghi chú nhỏ:** Phiên bản này được mình lấy nguồn gốc từ một project trên mạng (tiếc là mình không còn nhớ tên tác giả/link gốc nữa) rồi mang về *vibecode* lại thành như hiện tại. Mình đăng lên đây đơn giản chỉ muốn chia sẻ lại cho ai hữu duyên thấy được repo này thôi. Chúc các bạn sử dụng vui vẻ!

## ✨ Tính năng nổi bật

* **🖥️ Tích hợp trực tiếp với TradingView Desktop:** Kết nối liền mạch, tối ưu trải nghiệm sử dụng ngay trên ứng dụng máy tính.

* **🎨 Bộ công cụ vẽ đa dạng:** Tích hợp đầy đủ các nhóm công cụ kỹ thuật như đường kẻ (`lines`), Fibonacci (`fib`), hình học (`geometry`), và công cụ đo lường giao dịch (`trading`).

* **🛡️ Chặn popup quảng cáo:** Loại bỏ các thông báo nâng cấp gói và quảng cáo gây xao nhãng trên giao diện TradingView Desktop.

* **🌐 Hỗ trợ đa ngôn ngữ:** Tích hợp sẵn giao diện **Tiếng Việt** (`vi.js`) và **Tiếng Anh** (`en.js`).

* **💾 Tự động lưu trữ dữ liệu cục bộ:** Toàn bộ hình vẽ được đồng bộ và lưu an toàn ngay trên máy tính cá nhân.

## 📁 Cấu trúc dự án

```
TradingView_Ultimate/
├── assets/
│   ├── core/              # Xử lý logic cốt lõi (anchor, events, state)
│   ├── draw/              # Engine kết xuất hình vẽ và nhận diện tương tác (render, hit)
│   ├── i18n/              # Gói ngôn ngữ (en.js, vi.js)
│   ├── ui/                # Giao diện thanh công cụ, modal, style và các hình vẽ (shapes)
│   └── app.ico            # Biểu tượng ứng dụng
├── main.py                # File khởi chạy chính của chương trình
├── requirements.txt       # Danh sách thư viện Python cần thiết
├── TradingViewFree.spec   # Cấu hình đóng gói file thực thi (.exe) bằng PyInstaller
└── README.md              # Tài liệu hướng dẫn sử dụng
```

## 🚀 Cài đặt & Sử dụng

### Cách 1: Dùng ngay bản `.exe` (Khuyên dùng)

1. Truy cập mục [**Releases**](https://github.com/Od-TripleD/TradingView_Free/releases) trên trang repository.
2. Tải file `.exe` mới nhất về máy tính.
3. Mở **TradingView Desktop** và chạy trực tiếp file `.exe` vừa tải để sử dụng.

### Cách 2: Chạy từ mã nguồn Python

1. **Cài đặt thư viện:**
   Mở Terminal / CMD tại thư mục dự án và chạy:

   ```bat
   pip install -r requirements.txt
   ```

2. **Khởi chạy công cụ:**

   * **Chạy bình thường (có cửa sổ console để theo dõi log):**

     ```bat
     python main.py
     ```

   * **Chạy ngầm (không hiện cửa sổ đen CMD):**

     ```bat
     pythonw main.py
     ```

## 💾 Lưu trữ dữ liệu

Toàn bộ dữ liệu hình vẽ của bạn được tự động lưu trữ cục bộ tại đường dẫn:

```
%LOCALAPPDATA%\TradingViewFree\drawings.json
```

> **Mẹo:** Bạn có thể sao lưu file `drawings.json` định kỳ hoặc chuyển sang máy tính khác để giữ nguyên toàn bộ các đường phân tích kỹ thuật của mình.