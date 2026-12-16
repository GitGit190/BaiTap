# Kiến trúc Colen

[Trang chính](../README.md) · [Quyết định](decisions.md) · [Kế hoạch](implementation-plan.md)

Đây là kiến trúc đích. Chuyển Next.js starter vào workspace web ở phase P1. Một lệnh ở root điều phối hai tiến trình local. Trình duyệt gọi đường dẫn cùng origin, Fastify quyết định quyền và sở hữu dữ liệu.

```mermaid
flowchart LR
    User["Desktop / Mobile"] --> Web["Next.js · 3000"]
    Web -->|"/api/v1/*"| API["Fastify · 4000"]
    API --> Auth["Phiên và quyền"]
    Auth --> Service["Service nghiệp vụ"]
    Service --> Repo["Repository theo module"]
    Repo --> File["JsonStore · một tiến trình ghi"]
    File --> Volume[("Volume /data/db.json")]
    Contracts["Shared · DTO và Zod"] -.-> Web
    Contracts -.-> API
```

## Cây thư mục dự kiến

```text
colen/
├── apps/
│   ├── web/
│   │   ├── public/locales/
│   │   │   ├── vi/{common,auth,projects,teams,members,tasks,board,sprints,reports}.json
│   │   │   └── en/…                         # cùng namespace và key
│   │   ├── scripts/check-locales.mjs
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── (auth)/login/page.tsx
│   │   │   │   ├── (dashboard)/admin/{users,teams}/page.tsx
│   │   │   │   ├── (dashboard)/projects/page.tsx
│   │   │   │   └── (dashboard)/projects/[key]/
│   │   │   │       ├── list/page.tsx
│   │   │   │       ├── teams/[teamId]/{board,backlog,sprints,reports}/page.tsx
│   │   │   │       └── settings/{members,teams,activity}/page.tsx
│   │   │   ├── assets/icons/
│   │   │   ├── axios/axios.ts
│   │   │   ├── components/{ui,shared}/
│   │   │   ├── features/{auth,projects,teams,members,tasks,board,backlog,sprints,reports,audit}/
│   │   │   ├── i18n/{index.ts,locales.ts,formatters.ts,setLocale.ts,useLocale.ts}
│   │   │   ├── layouts/
│   │   │   ├── providers/
│   │   │   ├── services/{baseApi,authApi,projectsApi,teamsApi,tasksApi,sprintsApi,…}.ts
│   │   │   ├── store/{store.ts,hooks.ts,slices/}
│   │   │   ├── hooks/
│   │   │   └── type/
│   │   ├── next.config.ts
│   │   ├── Dockerfile
│   │   └── package.json
│   └── api/
│       ├── src/
│       │   ├── app.ts                       # buildApp cho test và server
│       │   ├── server.ts                    # cấu hình và listen
│       │   ├── config/
│       │   ├── plugins/{cookie,rateLimit}.ts
│       │   ├── hooks/{authenticate,authorize,requestLogger}.ts
│       │   ├── errors/{AppError,errorCodes,errorHandler,notFoundHandler}.ts
│       │   ├── database/{jsonStore,schema,seed,migrations}/
│       │   └── modules/{auth,users,projects,teams,permissions,tasks,sprints,reports,audit}/
│       ├── data/                            # dữ liệu local, loại khỏi Git
│       ├── tests/
│       ├── Dockerfile
│       └── package.json
├── packages/shared/src/{schemas,contracts,constants}/
├── docs/
├── AGENTS.md
├── compose.yaml
├── .env.example
├── package-lock.json
└── package.json
```

Tham khảo [cấu trúc week3-2](https://github.com/GitGit190/week3-2/tree/fcc931bfe60bd68e968c198c4e8656630eb53775/src), [các file locale](https://github.com/GitGit190/week3-2/tree/fcc931bfe60bd68e968c198c4e8656630eb53775/public/locales) và hai ảnh do người dùng cung cấp. Giữ ranh giới Axios, services, store và i18n. App Router đảm nhiệm routing thay cho router của dự án Vite mẫu. Dấu ngoặc nhọn trong cây biểu diễn các file hoặc thư mục cùng cấp.

## Ranh giới trách nhiệm

| Thành phần              | Trách nhiệm                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`                  | Đọc params, layout, loading, error, ghép trang. Server Components cho khung trang. Bọc bộ lọc client dùng `useSearchParams` trong Suspense.                   |
| `features/`             | UI và hook theo nghiệp vụ. React Hook Form + Zod cho form, dnd-kit cho Board, ECharts trong Client Component.                                                 |
| `axios/` và `services/` | Một Axios instance gọi `/api/v1`. `baseApi.ts` dùng custom baseQuery, truyền AbortSignal, chuẩn hóa lỗi. Từng module inject endpoints vào cùng RTK Query API. |
| `store/`                | Tạo store theo từng Provider, đăng ký reducer và middleware. Giữ trạng thái UI dùng chung, thao tác đang chờ. Dữ liệu máy chủ thuộc RTK Query.                |
| `packages/shared`       | DTO công khai, Zod schema, enum và mã lỗi. Không xuất model chứa password hash, session digest hay mã đọc file.                                               |
| Fastify                 | Route kiểm tra request và response, hook xác thực, service áp dụng quyền và quy tắc, repository truy vấn bản dữ liệu được truyền vào.                         |
| JsonStore               | Sở hữu snapshot đang dùng, hàng đợi ghi, kiểm tra toàn vẹn và thay file. Chi tiết trong [database](database.md).                                              |

## Luồng đọc và ghi

Mọi request API từ web đi qua endpoint RTK Query, `axiosBaseQuery` và Axios instance chung. Redux Toolkit quản lý state lớn hoặc dùng chung nhiều trang. Chi tiết về cache và component nằm trong [quy ước](conventions.md).

Fastify đăng ký logger HTTP `pino-http` ở `onRequest` trước xác thực để cả request bị từ chối cũng có log. Tách middleware phiên và quyền trong `hooks/`. Đăng ký handler lỗi và handler route không tồn tại ở root trong `app.ts` trước các module.

**List.** URL là nguồn bộ lọc, gồm trang và kích thước trang. Chuẩn hóa tham số trước khi làm cache key. Server giới hạn quyền trước khi đếm. Mỗi trang trả `items` và `meta`. Board có truy vấn riêng cho toàn bộ cặp, tránh dùng một trang List làm dữ liệu cột.

**Kéo thả.** Lưu thao tác chờ theo `taskId` với `requestId`, trạng thái đích và version gốc. Board, List và drawer cùng đọc trạng thái tạm này trên dữ liệu RTK Query. Chỉ khóa kéo thẻ đang chờ.

1. Khi thành công, cập nhật task theo version server trước khi bỏ trạng thái tạm. Tải lại các danh sách có thể đổi điều kiện lọc, số lượng hoặc trang.
2. Khi bị từ chối, bỏ riêng thao tác cùng taskId và requestId, giữ nguyên các thẻ khác. Không ghi đè toàn bộ mảng bằng snapshot cũ.
3. Khi xung đột hoặc mất phản hồi, đọc lại task để biết kết quả thật. Bỏ qua phản hồi cũ hơn version đã biết. Khi một truy vấn Board hoàn tất, vẫn áp dụng các thay đổi tạm chưa có kết quả trên các thẻ khác.

**Đổi sprint hay nhóm.** Vô hiệu hóa cache của List dự án, chi tiết, Board và Backlog cũ/mới, sprint và báo cáo bị tác động. Khi hết phiên, hủy request đang chờ, reset API state, xóa lớp trạng thái tạm trước khi cho người khác đăng nhập.

**Phân quyền.** Tách kiểm tra quyền khỏi việc render menu. Service dùng [chính sách](permissions.md) ngay trước thao tác. Web chỉ dùng các quyền được trả về để điều chỉnh UI. Dữ liệu cá nhân hóa cần `Cache-Control: private, no-store` trên HTTP.

## Môi trường chạy dự kiến

| Môi trường     | Web              | API nội bộ                          | Dữ liệu                  |
| -------------- | ---------------- | ----------------------------------- | ------------------------ |
| npm workspaces | `localhost:3000` | `http://127.0.0.1:4000`             | `apps/api/data/db.json`  |
| Docker Compose | `localhost:3000` | `http://api:4000` trên mạng Compose | named volume tại `/data` |

- Next rewrite chuyển tiếp `/api/v1/:path*` sang Fastify. Cấu hình `API_INTERNAL_URL` đúng môi trường khi build rewrite. Giữ cookie phiên và mã lỗi khi proxy.
- Web đọc cookie `colen_locale` để chọn bản dịch. Cả hai ngôn ngữ dùng chung URL và cây route. Việc đổi ngôn ngữ do web xử lý, độc lập với phiên Fastify.
- Cấu hình server riêng gồm `WEB_ORIGIN`, `DATA_DIR`, `LOG_LEVEL` và thông tin seed local. Chỉ web mở cổng ra host trong Compose. Cấu hình healthcheck cho API sau khi xác minh database. Không chạy nhiều API dùng cùng file.
- Dockerfile từng app dùng build context từ root để đọc lockfile và shared. Chạy dưới user không đặc quyền, kiểm tra quyền ghi volume. Dừng và tạo lại container phải giữ dữ liệu.
- Mục tiêu P1 là `npm run dev` ở root. Mục tiêu P7 là `docker compose up --build`. Đây là hai lệnh của hệ thống đích, chưa phải hướng dẫn chạy app hoàn chỉnh hôm nay.
