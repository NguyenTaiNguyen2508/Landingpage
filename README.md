# Landing page Fonez

Trang giới thiệu Fonez bằng tiếng Việt, dùng HTML, CSS và JavaScript thuần. Ảnh giao diện, phông chữ và video giới thiệu nằm trong thư mục này.

## Tài khoản và mua gói

Website chính: [fonez.pages.dev](https://fonez.pages.dev). Cloudflare Pages chạy hai route `functions/api/portal.js` và `functions/api/download.js`; Vercel vẫn dùng adapter trong `api/`. Hai nền tảng dùng chung nghiệp vụ Fetch API ở `lib/`, không duy trì hai bản logic thanh toán. `_routes.json` chỉ chuyển `/api/*` vào Functions; trang/ảnh/phông chữ vẫn là tài nguyên tĩnh.

Theo [routing của Pages Functions](https://developers.cloudflare.com/pages/functions/routing/), thư mục `functions/` nằm ở root repo, độc lập với thư mục output tĩnh. Khi triển khai từ Git, giữ build output tại root như site hiện tại; không dùng chế độ chỉ upload file tĩnh để thay thế bước build Functions. Đã kiểm tra bằng `wrangler pages functions build functions`.

Trên Cloudflare: Workers & Pages → **fonez** → Settings → **Variables and Secrets** → thêm vào **Production**:

- `FONEZ_WEBSITE_ORIGIN`: `https://fonez.pages.dev`.
- `FONEZ_GATEWAY_URL`: `https://fonez.duckdns.org`.
- `FONEZ_WEBSITE_PROXY_KEY`: cùng khóa riêng đã đặt trên Gateway; chọn **Encrypt**. Không đưa giá trị vào repo hoặc HTML.

Sau khi lưu, redeploy để Functions nhận các binding mới theo [hướng dẫn Cloudflare](https://developers.cloudflare.com/pages/functions/bindings/#secrets). File `.env.production.local` tại máy triển khai chỉ là bản cấu hình local bị Git bỏ qua; nó không tự cài biến trên Cloudflare. API trả 503 và không cho tạo đơn nếu thiếu cấu hình, không tự suy đoán origin hoặc bỏ qua khóa kết nối.

Yêu cầu mua gửi `expected_user_id` để Gateway so với phiên thật. Khi đổi tài khoản ở tab khác hoặc khi giá thay đổi, người dùng phải chọn/xác nhận lại. Giao diện tách từng lượt xác nhận, không gắn phản hồi đơn cũ vào gói vừa chọn. Proxy không xóa cookie từ phản hồi 401/logout đến muộn; Gateway thu hồi token lúc đăng xuất, cookie cũ hết hạn hoặc được ghi đè khi đăng nhập lại.

`account.html` là trang đăng ký OTP email, đăng nhập, chọn gói, tạo đơn payOS và xem lịch sử. Nút Tài khoản trên đầu landing dẫn đến trang này. Gói và giá lấy từ Gateway qua Node Function `api/portal.js`; không có giá hardcode trong giao diện. Giữ nguyên các luồng tải Store/MSI/Portable.

Để dùng trên hosting, đặt ba biến môi trường server: `FONEZ_WEBSITE_ORIGIN` (origin HTTPS của website), `FONEZ_GATEWAY_URL` (mặc định `https://fonez.duckdns.org`) và `FONEZ_WEBSITE_PROXY_KEY` (khóa ngẫu nhiên ít nhất 32 ký tự). Gateway cần `FONEZ_WEBSITE_URL` cùng origin và cùng proxy key; đồng thời chạy phiên bản có module `ai_gateway/web_portal.py`. Không đặt khóa vào HTML, JS frontend hoặc commit tệp `.env`.

Cookie đăng nhập HttpOnly/Secure/SameSite=Lax; access/refresh token desktop không được chuyển tới trình duyệt. Phiên web lưu bền trên Gateway nên không phụ thuộc bộ nhớ của một Vercel Function. Proxy yêu cầu đúng Origin cho mọi POST và chỉ chuyển tiếp route được cho phép. Chỉ dùng được đầy đủ trên HTTPS/backend đã cấu hình; máy chủ tĩnh hoặc `file://` không xử lý tài khoản/thanh toán.

Gói theo ngày mua trên web giữ trạng thái chờ kích hoạt, bắt đầu thời hạn khi đăng nhập bản app hỗ trợ tính năng này. Credit AI cộng khi Gateway xác nhận tiền. Mã giới thiệu giữ quan hệ hoa hồng; thưởng ngày Realtime được cấp khi kích hoạt trong app. Trang quay lại payOS không tự xác nhận đã trả tiền. Các phản hồi lỗi, thay giá và mã yêu cầu thử lại được xử lý riêng.

Kiểm tra proxy offline bằng `node tools/validate_portal.cjs` và `node tools/validate_pages.cjs`. Hướng dẫn đầy đủ về API, migration, rollback và thứ tự phát hành nằm ở `docs/website-purchases.md` trong repo Fonez. Cần triển khai Gateway và app trước khi mở mua gói trên website; chỉ đẩy landing lên GitHub chưa đủ để bật thanh toán.

## Xem tại máy

Mở `index.html` để xem trang và phát video giới thiệu. Để xem cả hai bài hướng dẫn YouTube ngay trong trang, chạy máy chủ tĩnh từ thư mục gốc của repo rồi mở địa chỉ bên dưới.

```powershell
python -m http.server 4173 --bind 127.0.0.1
```

[http://127.0.0.1:4173](http://127.0.0.1:4173)

## Đăng lên Vercel

Giữ **Root Directory** ở thư mục gốc của repo, chọn **Framework Preset** là **Other**, để trống **Build Command** và dùng `.` cho **Output Directory**. Vercel tự nhận Node.js Function trong `api/download.js`, không cần thêm dependency hay build. Khi dùng dịch vụ lưu trữ tĩnh khác, đăng các tệp của trang cùng `media/`, `fonts/` và `Fonez Introduction.mp4`; xem lưu ý về phiên bản tải bên dưới.

## Video và liên kết

Mục video có liên kết đến [kênh FONEZ Platform](https://www.youtube.com/@FONEZPlatform) và từng bài hướng dẫn. Phần giới thiệu dùng tệp MP4 tại chỗ. Trên HTTP hoặc HTTPS, khi người xem chọn bài hướng dẫn, `app.js` mới tạo trình phát YouTube. Khi mở trang từ tệp, các bài này mở trên YouTube.

## Tải trực tiếp và hướng dẫn mở ứng dụng

Các nút **Tải Fonez** mở cùng một popover hướng dẫn. Ba lựa chọn theo thứ tự **Microsoft Store → MSI → Portable**; Microsoft Store được chọn sẵn. Nút **Mở Microsoft Store** mở [trang Fonez do người dùng cung cấp](https://apps.microsoft.com/detail/9NPPRC87WG8S?hl=neutral&gl=VN&ocid=pdpshare) trong tab mới để tiếp tục tải/cài, không giả lập đây là URL tệp trực tiếp. Hai bản MSI và Portable vẫn tải qua HTTPS từ Gateway Oracle. Windows có thể hỏi vị trí lưu hoặc cảnh báo về tệp tải xuống theo cài đặt của người dùng.

- Trên Vercel, `app.js` gọi `/api/download?metadata=1` khi mở hướng dẫn để cập nhật phiên bản, dung lượng và URL tải. Function đọc manifest `stable` ở Gateway phía server vì Gateway chưa cho phép CORS từ landing. File EXE đi thẳng từ Oracle đến người tải, không đi qua Vercel.
- `/api/download` (không có `metadata=1`) chuyển hướng HTTP 302 tới bản stable hiện tại. URL đầu ra bị giới hạn ở artifact HTTPS của Gateway; không nhận URL đích từ người dùng.
- Khi mở bằng `file://`, máy chủ tĩnh, hoặc không lấy được metadata, nút tải dùng URL artifact đã xác minh của **v1.1.0 (98.377.216 byte)** được ghi sẵn trong HTML. Trang không gọi đây là bản mới nhất nếu chưa kiểm tra được. Khi phát hành bản mới cho hosting tĩnh, cập nhật URL và thông tin dự phòng trong `index.html`, cùng thông báo phiên bản dự phòng trong `app.js`.
- Hướng dẫn phân biệt SmartScreen với Smart App Control, và trình bày từng bước thêm ngoại lệ cho đúng thư mục Fonez khi đã xác minh cảnh báo. Không tự thay đổi cài đặt bảo mật trên máy người dùng. Hướng dẫn vẫn đọc được và nút tải dự phòng vẫn dùng được khi JavaScript bị tắt.

Nguồn đối chiếu cho nội dung hướng dẫn (không thay thế các bước trong popover): [Smart App Control – Quantrimang](https://quantrimang.com/cong-nghe/windows-11-phong-ngua-phan-mem-doc-hai-188265), [ngoại lệ Defender – Quantrimang](https://quantrimang.com/cong-nghe/them-ngoai-le-trong-windows-defender-172110), [Smart App Control – Microsoft](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions), [Virus & threat protection – Microsoft](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/virus-and-threat-protection-in-the-windows-security-app). Thông tin bật lại Smart App Control ưu tiên tài liệu Microsoft mới hơn: các bản Windows mới hỗ trợ bật lại mà không cần cài lại hệ điều hành.

## Microsoft Store, MSI và Portable

Popover tải có ba lựa chọn theo thứ tự **Microsoft Store**, **Bản cài đặt MSI** (chọn thư mục, mở từ Start Menu), **Portable** (EXE, không cài đặt). Thứ tự hướng dẫn khi JavaScript tắt cũng giống thứ tự lựa chọn. Chuyển lựa chọn sẽ đổi đúng hướng dẫn và nút tải; các phản hồi metadata đến muộn không được đổi lựa chọn người dùng.

- Microsoft Store dùng đúng URL sản phẩm `9NPPRC87WG8S`, được chọn sẵn và không gọi API metadata Gateway. Hướng dẫn có ba bước mở trang, tải/cài theo Microsoft Store, rồi mở Fonez. Không gán phiên bản hoặc dung lượng của bản Portable cho Store. Chuyển về MSI/Portable bỏ thuộc tính mở tab mới; Portable giữ tên tệp tải `Fonez.exe`.
- Hướng dẫn xử lý cảnh báo Windows chỉ hiện khi chọn MSI hoặc Portable. Cả ba lựa chọn đều có liên kết dùng được khi JavaScript tắt.

- `/api/download?format=portable` giữ nguyên kênh EXE; bỏ `format` cũng mặc định Portable để tương thích các link cũ.
- `/api/download?format=msi` đọc `/v1/app-installers/stable`, kiểm tra định dạng MSI và chỉ trả URL artifact `.msi` của Gateway. Thêm `metadata=1` để nhận JSON thay vì chuyển hướng.
- Gateway trả 204 khi chưa phát hành MSI: giao diện báo chưa có MSI và giữ lựa chọn Portable dùng được. Lỗi mạng không tự đổi MSI thành EXE.
- Trên hosting tĩnh hoặc khi mở file, MSI dùng `https://fonez.duckdns.org/v1/app-installers/download`; Gateway quyết định bản hiện hành tại lúc bấm. Link này chỉ hoạt động sau khi Gateway đã triển khai kênh MSI và đã có MSI phát hành. Portable vẫn giữ URL EXE dự phòng đã xác minh.
- Không thay đổi giao thức cập nhật trong app. MSI là kênh cài đặt mới; sau khi cài, Fonez tiếp tục cập nhật bằng EXE.

## Hoa hồng giới thiệu / Affiliate

Mục `#affiliate` giới thiệu ngắn chương trình; `#details-affiliate` mở bằng cùng popover “Xem thêm” của các tính năng. Nội dung dựa trên `ai_gateway/referral.py`, `ai_gateway/payment.py`, giao diện `static/js/license_ui.js` và các trường chính sách chung trong `billing_settings` trên Oracle, đọc ở chế độ chỉ đọc ngày **22/11/2026**. Không đọc hoặc sao chép dữ liệu người giới thiệu, đơn hàng hay tài khoản ngân hàng.

Chính sách chung tại thời điểm đối chiếu: chương trình đang bật; tặng 7 ngày Realtime khi đăng ký qua mã hợp lệ; 30% cho đơn Realtime trực tiếp đầu tiên đủ điều kiện từ 100.000đ thực nhận; 10% cho Realtime tiếp theo đủ điều kiện và credit AI; 5% cấp hai. Realtime dưới ngưỡng không có hoa hồng trực tiếp và không tiêu thụ mức đầu tiên. Hoa hồng chờ đối soát trước khi chi trả; người nhận cần bổ sung đủ thông tin ngân hàng. Không cam kết lịch trả, ngưỡng rút hay tự động chuyển tiền khi hệ thống không quy định.

Đây là nội dung tĩnh, không tự đồng bộ cấu hình Gateway và không thay đổi chính sách của app. Khi đổi tỷ lệ, điều kiện hoặc số ngày thưởng, cập nhật cả phần giới thiệu và popover, cùng ngày đối chiếu. Chính sách riêng và thay đổi về sau cần xem lại trong Tài khoản Fonez → Chương trình giới thiệu.

## Giới thiệu chiến lược và Telegram Control

Phần mở đầu nói rõ có thể viết AFL trực tiếp trong Fonez, không cần AmiBroker; hỗ trợ thêm Python, Pine Script (TradingView) và chế độ Visual. AmiBroker Plugin vẫn là lựa chọn riêng cho người muốn giữ chiến lược chạy trên AmiBroker.

Mục `#telegram-control` và popover `#details-telegram-control` dùng cùng bố cục và cơ chế “Xem thêm” của các tính năng. Hình menu là minh họa bằng HTML/CSS, ghi rõ là minh họa và dùng tên mục có thật; không phải ảnh chụp tài khoản hay trạng thái giao dịch trực tiếp.

Nội dung Telegram đối chiếu mã nguồn Fonez ngày **22/11/2026**: `telegram_control_views.py`, `telegram_control_service.py`, `telegram_live_control.py`, `telegram_operations_menu.py`, `telegram_account_auth.py`, `telegram_app_updates.py` và hướng dẫn cảnh báo mất kết nối trong `ai_gateway/README.md`. Bao gồm tra cứu tài khoản/vị thế/sổ lệnh, đặt lệnh tay, quản lý bot, hẹn giờ, báo cáo và biểu đồ, cảnh báo mất kết nối, xác thực tài khoản và cập nhật ứng dụng. Quyền thao tác phụ thuộc cấu hình đã cấp trong Fonez. Điều khiển và lịch hẹn cần ứng dụng đang mở trên máy có mạng; cảnh báo mất kết nối do Gateway theo dõi riêng sau khi người dùng bật.
