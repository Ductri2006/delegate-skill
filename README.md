# delegate-skill

[English](README.en.md)

Plugin cho Claude Code: bạn giao một việc, **Claude làm lead**, **Codex hoặc Antigravity viết code**, và khi việc rủi ro cao thì có thêm người review thứ hai. Người viết làm trong một git worktree riêng, nên không đụng vào thư mục bạn đang mở.

```text
/delegate:task Thêm kiểm tra số điện thoại ở form đăng ký, có test
```

> **Bản thử nghiệm (0.1).** Phần Codex đã chạy thật trên repo mẫu ở Windows. Phần Antigravity mới chạy thật vài lượt trên ví dụ nhỏ, cả viết lẫn review, chưa thử với thay đổi lớn. Nó cũng hay báo hết quota; khi đó một agent Claude khác review thay. Hãy xem kỹ diff trước khi đồng ý commit.

## Nguyên tắc làm việc

Khi Codex hoặc Antigravity viết code (chế độ `build` và `full`), một việc chỉ được coi là xong khi qua đủ 5 bước:

| | Nguyên tắc | Nếu không đạt |
|---|---|---|
| 1 | **Biết thế nào là xong trước khi làm.** Mỗi việc có ít nhất một tiêu chí mà test hoặc một dòng code chứng minh được. | Không cho bắt đầu |
| 2 | **Giao việc rõ ràng.** Bản giao việc ghi file nào được sửa, test nào bị khóa và lệnh test nào phải chạy. | Sửa ngoài phạm vi: không cho commit |
| 3 | **Test phải đạt trên đúng code hiện tại.** Code đổi sau khi test thì phải test lại. | Không cho commit |
| 4 | **Review đúng bản code cuối.** Claude đọc diff, không tin lời tự khai của người viết. Ở `full`, hoặc khi có file nhạy cảm bị sửa, phải có thêm người review thứ hai: Codex hoặc Antigravity, tùy ai không viết, hoặc một agent Claude khác. Không ai được tự review code của mình. | Không cho commit khi người review thứ hai chưa xem đúng bản code cuối, hoặc khi còn lỗi nặng chưa có quyết định. Việc Claude tự đọc diff chỉ dựa vào lời dặn |
| 5 | **Mỗi tiêu chí phải có bằng chứng.** Bằng chứng là tên test hoặc dòng code, ghi cho đúng bản code hiện tại. | Thiếu một mục, hoặc nêu dòng code không tồn tại, thì không cho commit |

Qua đủ 5 bước, Claude báo cáo cho bạn và chỉ commit khi bạn đồng ý. Hãy đọc kỹ báo cáo đó, vì script có những điều không kiểm tra được:

- Script biết bằng chứng có đủ không và dòng code được nêu có tồn tại không, nhưng không biết nó có chứng minh được tiêu chí hay không.
- Script không biết Claude có đọc diff hay chưa. Với file nhạy cảm, script tự đòi người review thứ hai; các trường hợp `full` khác thì Claude là bên bật điều kiện đó. Khi agent Claude review thay, script chỉ ghi nhận kết quả Claude đưa. Báo cáo cần nêu tên người review thứ hai; nếu không thấy, hãy hỏi lại.
- Nếu việc không khai báo lệnh test, script chỉ cảnh báo. Script cũng cảnh báo khi trong worktree có file bị gitignore mà test có thể đang dựa vào.

## Vì sao có plugin này

Các điều kiện chặn ở trên và giới hạn dưới đây do script kiểm tra, không chỉ dặn trong prompt, nên Codex và Antigravity không tự nới được. Claude là bên chạy script và được dặn không lách, nhưng script không ngăn được Claude tự chạy `git commit` hay mở một lượt mới. Vì vậy bạn vẫn nên để ý các lệnh Claude xin chạy. Các điều kiện trước khi commit áp dụng cho chế độ `build` và `full`; ở `solo` và `review`, Claude sửa thẳng trong thư mục bạn đang mở.

- Mỗi việc tối đa 2 lần viết (viết + 1 lần sửa) và 2 lần review của Codex hoặc Antigravity.
- Có timeout: viết 2 tiếng, review 5 phút, mỗi lệnh test 10 phút.
- Không commit nếu có file ngoài phạm vi, file `.env*`, migration cũ bị sửa, hoặc diff có vẻ chứa khóa bí mật.
- Mỗi lỗi nặng (`blocker`, `major`) mà người review nêu ra phải có quyết định trước khi commit: đã sửa, bác bỏ kèm lý do, hoặc để sau kèm lý do. Lỗi `blocker` không được để sau. Script không bắt sửa hết mọi lỗi, để tránh vòng review kéo dài mãi.
- File được coi là nhạy cảm khi đường dẫn có chữ liên quan tới đăng nhập, bảo mật, mật khẩu, thanh toán hoặc migration. Thêm mẫu của riêng bạn bằng `DELEGATE_SENSITIVE`.
- Không có lệnh push, merge hay xóa.

Claude cũng được dặn khóa các test có sẵn khi giao việc, và chạy thêm test của phần code đang dùng chỗ sắp sửa. Đây là lời dặn, script không ép Claude làm; nhưng test nào đã khóa thì script không cho commit nếu nó bị sửa.

## Công cụ tương tự

- [openai/codex-plugin-cc](https://github.com/openai/codex-plugin-cc): plugin chính thức của OpenAI, hợp nếu bạn chỉ cần gọi Codex từ Claude Code.
- [amElnagdy/delegate-skills](https://github.com/amElnagdy/delegate-skills): dự án khác, không liên quan tới repo này. Hỗ trợ nhiều CLI hơn hẳn và chia việc theo nhóm.

Repo này nhỏ hơn, tập trung vào một quy trình cố định với các giới hạn ở trên.

## Cần có

- [Claude Code](https://code.claude.com)
- Node.js 22.5 trở lên và Git
- Codex đã đăng nhập: Codex CLI, hoặc extension ChatGPT/Codex trong VS Code
- Không bắt buộc: Antigravity CLI (`agy`) đã đăng nhập

## Cài đặt

Chạy trong terminal:

```bash
claude plugin marketplace add Ductri2006/delegate-skill
claude plugin install delegate@ductri-delegate
```

Sau đó mở một phiên Claude Code mới và gõ `/delegate:task`.

Nếu dùng Claude Code trong terminal, bạn cũng có thể gõ `/plugin marketplace add ...` và `/plugin install ...` ngay trong đó. Khung chat trong VS Code không nhận hai lệnh này: hãy dùng terminal như trên, hoặc gửi riêng `/plugin` để mở màn hình quản lý plugin.

Nếu quen dùng [`npx skills`](https://github.com/vercel-labs/skills), bạn cài bằng lệnh dưới đây rồi gõ `/delegate`. Skill này chỉ chạy với Claude Code. Chọn một trong hai cách, đừng cài cả hai.

```bash
npx skills add Ductri2006/delegate-skill -g -a claude-code --rename delegate
```

Muốn dùng thử mà không cài, tải repo về rồi chạy `claude --plugin-dir <thư mục repo>`.

**Cập nhật:** chạy hai lệnh dưới đây rồi mở phiên Claude Code mới. Nếu cài bằng `npx skills`, chạy lại lệnh cài.

```bash
claude plugin marketplace update ductri-delegate
claude plugin update delegate@ductri-delegate
```

**Gỡ:** `claude plugin uninstall delegate@ductri-delegate`.

## Cách dùng

Claude tự chọn chế độ. Bạn cũng có thể ghi tên chế độ vào cuối câu.

| Chế độ | Khi nào | Ai làm |
|---|---|---|
| `solo` | Sửa nhỏ, UI, docs | Claude tự làm |
| `review` | Sửa vừa, dễ sai logic | Claude viết, Codex review |
| `build` | Việc dài, phạm vi rõ, có test | Codex hoặc Antigravity viết, Claude review |
| `full` | Phân quyền, migration, bảo mật | Codex hoặc Antigravity viết, Claude và một người khác cùng review |

Một việc `build` diễn ra như sau:

1. Claude đọc code rồi viết bản giao việc: file được sửa, test bị khóa, thế nào là xong và lệnh test cần chạy.
2. Claude hỏi bạn trước khi tạo worktree lần đầu trong project, rồi chạy test một lần để biết test nào đã hỏng sẵn.
3. Người viết làm code. Claude đọc diff, cho sửa thêm tối đa một lần, rồi chạy test.
4. Claude báo cáo: đã đổi gì, kết quả test, và bằng chứng cho từng tiêu chí. Ví dụ: "Phần trăm âm thì báo lỗi: `discount.js:3`, test 'rejects negative discounts'".
5. Bạn đồng ý thì Claude mới commit.

Chế độ `full` thêm người review thứ hai ở bước 3. Code sửa sau lượt review đó thì phải review lại mới commit được.

**Chọn ai làm gì:** bạn ghi thẳng vào câu giao việc.

| Muốn chọn | Cách làm |
|---|---|
| Người viết và model | `/delegate:task <việc>, cho Antigravity viết bằng Gemini Helium XHigh` hoặc `..., cho Codex viết bằng gpt-6-luna` |
| Người review thứ hai | `/delegate:task <việc> full, Codex viết, Antigravity review` |
| Lead | Lead là model Claude đang chạy phiên đó. Chọn bằng `/model` trước khi giao việc |

Người review thứ hai phải là công cụ khác với người viết: để Gemini Carbon xem code của Gemini Helium thì không được tính, vì cả hai đều chạy qua Antigravity.

Không ghi gì thì Codex viết, với model trong cấu hình của Codex. Muốn đổi mặc định lâu dài, đặt `DELEGATE_WRITER=agy` và `DELEGATE_AGY_MODEL`. Lệnh `agy models` liệt kê các model của Antigravity, `agy usage` cho biết còn bao nhiêu lượt. Antigravity không tự chạy test được, nên Claude chạy test sau khi nó viết xong.

**Lấy code về nhánh của bạn:** commit nằm trên nhánh riêng tên `delegate/<mã việc>`, chưa có trong nhánh bạn đang làm. Bạn có thể nhờ Claude ghép, hoặc tự làm:

```bash
git diff main...delegate/<mã việc>    # xem thay đổi, đổi main thành nhánh của bạn
git merge delegate/<mã việc>
```

**Dọn dẹp:** plugin không tự xóa gì. Khi đã ghép xong, xem `git worktree list`, rồi chạy `git worktree remove <đường dẫn>` và `git branch -d delegate/<mã việc>`. Giữ worktree lại cũng được, việc sau sẽ dùng tiếp.

Project phải là repo git có ít nhất một commit. Worktree bắt đầu từ commit gần nhất, nên thay đổi chưa commit không có trong đó. File bị gitignore như `.env` cũng vậy, vì thế test cần `.env` có thể fail.

**Xem lại những gì bị bỏ sót:** gõ `/delegate:task chạy audit cho repo này`. Kết quả gồm các việc còn dang dở và các commit không đi qua plugin. Lệnh này chỉ đọc, không chặn gì, và không biết ai đã tạo các commit đó.

**Xem agent đang làm gì:** khi bắt đầu một việc `build`, Claude đưa bạn lệnh `watch` để dán vào terminal khác. Người viết hiện từng bước; `agy` khi review thì chỉ báo khi xong.

## Quyền riêng tư và an toàn

- Code và mô tả việc được gửi tới OpenAI, và tới Google nếu dùng `agy`. Quota tính vào tài khoản của bạn. Đừng dùng với code bạn không được phép gửi ra ngoài.
- Codex chạy trong sandbox, chỉ được ghi trong worktree và một thư mục tạm riêng. **Nhưng nó vẫn có thể đọc file khác trên máy.** Việc không đọc `.env` hiện chỉ dựa vào prompt.
- Khi `agy` viết code, nó bị cấm chạy lệnh, vào web và mở thư mục project gốc của bạn. Nó chỉ sửa được trong worktree và thư mục tạm của máy. Giới hạn này do chính Antigravity thực hiện, script chỉ khai báo.
- Khi review, `agy` được yêu cầu chỉ đọc, nhưng có thể vẫn sửa được file. Nếu code thay đổi trong lúc review, script báo lỗi và bỏ kết quả đó.
- Lệnh test chạy bằng quyền bình thường của bạn, không trong sandbox. Claude được dặn đọc diff trước khi chạy test.
- Phần nhận diện khóa bí mật chỉ bắt được vài dạng phổ biến.
- Brief, log và báo cáo nằm trong `~/.delegate/runs`, có thể chứa một phần code của bạn. Gỡ plugin không xóa thư mục này.

## Tùy chỉnh bằng biến môi trường

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `DELEGATE_CODEX`, `DELEGATE_AGY` | Đường dẫn đầy đủ tới CLI | Tự tìm |
| `DELEGATE_MODEL` | Model của Codex | Theo `config.toml` của Codex |
| `DELEGATE_WRITER` | Ai viết code: `codex` hoặc `agy` | `codex` |
| `DELEGATE_AGY_MODEL` | Model của Antigravity | Theo cài đặt của Antigravity |
| `DELEGATE_WT` | Nơi đặt worktree | `~/.delegate/worktrees` |
| `DELEGATE_RUNS` | Nơi lưu log | `~/.delegate/runs` |
| `DELEGATE_SENSITIVE` | Thêm file nhạy cảm, cách nhau bằng dấu phẩy, ví dụ `src/pay/**,lib/crypto/**` | Không có |
| `DELEGATE_WRITE_MS`, `DELEGATE_REVIEW_MS`, `DELEGATE_CHECK_MS` | Timeout, tính bằng mili giây | 7200000, 300000, 600000 |

## Phát triển

```bash
npm test                              # dùng agent giả, không tốn quota
claude plugin validate --strict .
```

Báo lỗi hoặc góp ý: mở issue, kèm nội dung dòng `STOP` và kết quả của lệnh `doctor`. Để lấy kết quả đó, gõ `/delegate:task chạy doctor rồi cho tôi xem kết quả`. Nhớ xóa tên người dùng trong đường dẫn trước khi gửi.

## Giấy phép

[MIT](LICENSE). Dự án cá nhân, không liên kết với Anthropic, OpenAI hay Google.
