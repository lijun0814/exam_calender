# 핸드폰 · 컴퓨터 클라우드 동기화 설정 가이드 (`SETUP_SYNC.md`)

이 문서는 **내신 시험대비 공부 캘린더**를 별도의 백엔드 서버 없이 무료로 Supabase에 연결해, 컴퓨터와 스마트폰에서 실시간으로 동기화하는 방법을 단계별로 안내합니다.

> **참고:** 아래 설정을 하지 않고 `config.js`를 비워 두면, 앱은 자동으로 **로컬 모드(`localStorage`)**로 안전하게 동작합니다.

---

## 1단계. Supabase 프로젝트 만들기 & `config.js` 입력하기

1. [Supabase](https://supabase.com)에 접속해 **Start your project** → GitHub 계정 등으로 무료 로그인합니다.
2. **New project**를 눌러 새 프로젝트를 만듭니다.
   - **Name**: `exam-calendar` (원하는 이름)
   - **Database Password**: 분실하지 않게 안전한 비밀번호를 입력합니다.
   - **Region**: 한국과 가장 가까운 `Northeast Asia (Seoul)` 또는 `Northeast Asia (Tokyo)` 선택을 권장합니다.
   - **Create new project** 클릭 후 1~2분 정도 기다립니다.
3. 프로젝트가 생성되면 왼쪽 메뉴에서 **Project Settings(톱니바퀴 아이콘) → Data API** 또는 **API Keys** 메뉴로 이동합니다.
   - **Project URL** (예: `https://xxxxxxxxxxxx.supabase.co`) 복사
   - **Project API keys** 중 **`anon` `public`** 키(또는 Publishable key) 복사
4. 프로젝트 폴더의 **`config.js`** 파일을 열어 복사한 값을 붙여넣고 저장합니다.

```js
window.EXAM_CALENDAR_CONFIG = {
  SUPABASE_URL: "https://여기에-내-프로젝트-URL.supabase.co",
  SUPABASE_ANON_KEY: "여기에-내-ANON-PUBLIC-KEY"
};
```

> **보안 안내:** `SUPABASE_ANON_KEY`는 브라우저에서 공개되어도 되도록 설계된 공개 키이며, 실제 데이터 접근은 아래 2단계에서 설정하는 **RLS(Row Level Security)** 정책이 로그인한 본인만 읽고 쓸 수 있게 보호합니다.

---

## 2단계. SQL Editor에서 테이블·보안(RLS)·실시간 동기화 설정하기

1. Supabase 왼쪽 메뉴에서 **SQL Editor**를 클릭하고 **New query**를 누릅니다.
2. 아래 SQL 코드 전체를 복사해서 붙여넣은 뒤 오른쪽 아래 **Run** 버튼을 클릭합니다.

```sql
create table if not exists public.planner_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text not null default ''
);

alter table public.planner_states enable row level security;

create policy "Users manage own planner state"
  on public.planner_states
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter publication supabase_realtime add table public.planner_states;
```

3. 아래쪽에 `Success. No rows returned` 메시지가 뜨면 테이블, 본인 전용 보안 정책(RLS), 실시간 동기화(Realtime)가 모두 설정된 것입니다.

### 팁: 혼자 빠르게 쓰려면 이메일 인증(Confirm email) 끄기
기본 설정에서는 회원가입 시 이메일 인증 링크를 눌러야 로그인됩니다. 혼자서 바로 계정을 만들어 쓰고 싶다면 아래 설정을 꺼 두면 편합니다.
1. Supabase 왼쪽 메뉴에서 **Authentication → Providers → Email** (또는 **Sign In / Providers → Email**)으로 이동합니다.
2. **Confirm email** 스위치를 **OFF**로 바꾼 뒤 **Save**를 누릅니다.
3. 이제 웹앱 상단 **`로그인` → `회원가입`**에서 이메일과 비밀번호(6자 이상)만 입력하면 메일 확인 없이 즉시 로그인됩니다.

---

## 3단계. 무료 배포하고 스마트폰 홈 화면에 추가하기

로컬 파일(`index.html`)은 컴퓨터에서만 열리므로, 스마트폰에서도 접속하려면 무료 정적 호스팅에 올려두면 됩니다.

### 방법 A: GitHub Pages로 무료 배포 (가장 간단)
1. GitHub에 새 저장소(Repository)를 하나 만들고, 현재 폴더의 파일(`index.html`, `styles.css`, `app.js`, `config.js`, `manifest.json`, `sw.js`, `icons/` 폴더, `.github/` 폴더)을 업로드합니다.
2. 저장소의 **Settings → Pages**로 이동합니다.
3. **Source**를 `Deploy from a branch`, **Branch**를 `main` / `/ (root)`로 선택하고 **Save**를 누릅니다.
4. 1~2분 뒤 표시되는 주소(`https://내아이디.github.io/저장소이름/`)로 컴퓨터와 스마트폰에서 접속합니다.

### 방법 B: Vercel로 무료 배포
1. [Vercel](https://vercel.com)에 GitHub 계정으로 로그인합니다.
2. **Add New → Project**에서 위 GitHub 저장소를 선택합니다.
3. 빌드 설정은 건드리지 않고(**Framework Preset: Other**) **Deploy**를 누르면 즉시 주소가 발급됩니다.

### 스마트폰 홈 화면에 앱처럼 추가하기
- **아이폰 (Safari)**: 배포된 주소로 접속 → 하단 **공유(네모+화살표) 버튼** → **홈 화면에 추가**
- **안드로이드 (Chrome)**: 배포된 주소로 접속 → 오른쪽 위 **⋮ 메뉴** → **홈 화면에 추가** (또는 앱 설치)

### 처음 로그인할 때 동작 안내
1. **컴퓨터**에서 먼저 로그인하면 *"이 기기에 저장된 기존 일정을 클라우드로 업로드할까요?"* 창이 뜹니다. **클라우드로 업로드**를 누르면 기존 일정이 서버에 올라갑니다.
2. 이후 **스마트폰**에서 같은 이메일·비밀번호로 로그인하면 컴퓨터의 일정·투두·공부시간·시험범위가 자동으로 불러와지며, 어느 쪽에서 수정하든 약 0.5초 내외로 자동 동기화됩니다.

---

## 4단계. Supabase 무료 플랜 자동 일시중지 방지 (GitHub Actions)

Supabase 무료 플랜은 7일 동안 DB 요청이 없으면 프로젝트가 일시 중지(Pause)될 수 있습니다. 프로젝트에 포함된 `.github/workflows/keep-supabase-alive.yml` 워크플로는 **4일마다 자동으로 Supabase에 가벼운 조회 요청을 보내** 일시 중지를 막아줍니다.

1. GitHub 저장소 상단에서 **Settings → Secrets and variables → Actions**로 이동합니다.
2. **New repository secret** 버튼을 눌러 아래 2개의 시크릿을 각각 등록합니다 (`config.js`에 넣었던 값과 동일합니다).
   - Name: `SUPABASE_URL` / Secret: `https://여기에-내-프로젝트-URL.supabase.co`
   - Name: `SUPABASE_ANON_KEY` / Secret: `여기에-내-ANON-PUBLIC-KEY`
3. 저장소 상단 **Actions** 탭으로 이동해 왼쪽의 **Keep Supabase Alive**를 선택합니다.
4. **Run workflow** 버튼을 눌러 수동 실행 테스트를 진행하고, 초록색 체크 표시(성공)가 뜨는지 확인합니다. 이후에는 4일에 한 번씩 자동으로 실행됩니다.
