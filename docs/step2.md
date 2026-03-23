# Step 2: 앱 컨테이너화 — Docker + Helm으로 EKS에 Next.js 배포

## 📖 이해해야 할 내용

### Docker

- 컨테이너화(Containerization) 개념
    - 앱과 실행 환경(Node.js, 의존성 등)을 하나의 이미지로 패키징해요.
    - 어디서든 동일하게 실행되는 것이 핵심이에요.
- Dockerfile
    - 이미지를 만드는 레시피에요. 베이스 이미지 선택 → 의존성 설치 → 빌드 → 실행 단계로 구성돼요.
- Multi-stage build
    - 빌드용 이미지와 실행용 이미지를 분리해서 최종 이미지 크기를 줄여요.
    - 참고: https://docs.docker.com/build/building/multi-stage/

### ECR (Elastic Container Registry)

- Docker Hub와 같은 역할이지만, AWS 내부에서 사용하는 프라이빗 이미지 저장소에요.
- EKS 워커 노드가 ECR에서 이미지를 pull 해서 Pod을 실행해요.
- Step 1에서 이미 ECR 레포지토리(cloud-infra-lab/next-app)를 만들어뒀어요.

### Helm

- Kubernetes 패키지 매니저에요.
- Deployment, Service 등 K8S 리소스를 YAML 템플릿으로 묶어서 한 번에 배포해요.
- values.yaml에서 이미지 URL, 포트, replicas 등을 변경할 수 있어서 환경별 배포가 편해요.
- 참고: https://helm.sh/docs/intro/quickstart/

### Next.js 앱 구성

- 이후 Step 4(envoy-auth)에서 인증을 인프라로 옮기는 과정을 보여주기 위해, 앱에 간단한 인증 체크를 포함해요.
    - `/` — 메인 페이지 (누구나 접근 가능)
    - `/user` — 유저 페이지 (인증 API 호출 결과를 표시)
    - `/api/me` — x-user-id 헤더가 없으면 401, 있으면 유저 정보 반환
- Step 4에서 envoy-auth를 붙인 후, 앱의 헤더 체크 로직을 제거해요. 인프라가 인증을 대신 처리하니까요.

## 📦 제공되는 코드

- 이 Step에서는 모든 코드를 직접 작성해요.
    - Next.js 앱 (app/ 폴더: 메인 페이지, 유저 페이지, 인증 API)
    - Dockerfile (multi-stage build)
    - Helm 차트 (helm/next-app/ 폴더)
- 참고 자료:
    - Next.js Dockerfile 예제: https://github.com/vercel/next.js/blob/canary/examples/with-docker/Dockerfile
    - Helm 차트 구조: https://helm.sh/docs/chart_template_guide/getting_started/

## 🔧 실습 내용

### 1단계: Next.js 앱 생성

- `npx create-next-app@latest app` 으로 프로젝트를 생성하세요.
- 세 개의 엔드포인트를 구현하세요:
    - `GET /` → 메인 페이지. 자유롭게 구성하세요. "Cloud Infra Lab" 정도의 제목이면 충분해요.
    - `GET /user` → 유저 페이지. 아래에 만든 API를 호출하고, 결과를 화면에 표시해요.
    - `GET /api/me` → 인증 체크 API. 아래 로직을 구현하세요:
        - 요청 헤더에 `x-user-id`가 없으면 → 401 응답
        - `x-user-id`가 있으면 → 더미 유저 정보를 JSON으로 반환 (예: `{ userId: "user-123", name: "Test User" }`)

### 2단계: Dockerfile 작성

- app/ 폴더에 Dockerfile을 작성하세요.
- 아래 조건을 만족해야 해요:
    - Node.js 베이스 이미지 사용
    - Multi-stage build로 빌드 / 실행 단계 분리
    - 최종 이미지에서 `next start`로 앱 실행
    - 포트 3000 노출
- 힌트: Next.js 공식 Dockerfile 예제를 참고하세요 → https://github.com/vercel/next.js/blob/canary/examples/with-docker/Dockerfile
- 로컬에서 빌드하고 실행해서 동작을 확인하세요:

```bash
cd app
docker build -t next-app .
docker run -p 3000:3000 next-app
# http://localhost:3000 에서 메인 페이지 확인
# curl -H "x-user-id: user-123" http://localhost:3000/api/me 로 API 확인
```

### 3단계: Helm 차트 작성

- `helm/next-app/` 폴더에 Helm 차트를 작성하세요.
- 아래 파일들을 구성해야 해요:
    - `Chart.yaml` — 차트 이름, 버전
    - `values.yaml` — 설정값 (이미지 URL, 포트, replicas 등)
    - `templates/deployment.yaml` — Pod 배포 정의
    - `templates/service.yaml` — 네트워크 접근 정의
- Helm 템플릿 문법:
    - `{{ .Values.xxx }}`로 values.yaml의 값을 주입할 수 있어요.
    - 예: values.yaml에 `replicaCount: 2`가 있으면, deployment.yaml에서 `replicas: {{ .Values.replicaCount }}`로 사용해요.
- 참고: https://helm.sh/docs/chart_template_guide/getting_started/
- 작성 후, `helm template ./helm/next-app` 명령으로 템플릿이 정상적으로 렌더링되는지 확인하세요.

### 4단계: 인프라 띄우기 + ECR Push

- Step 1과 동일하게 인프라를 띄우세요.

```bash
cd infra
terraform init
terraform apply    # 약 10분 소요
```

- kubeconfig를 설정하세요.

```bash
aws eks update-kubeconfig --name cloud-infra-lab --region ap-northeast-2
kubectl get nodes    # 노드 Ready 확인
```

- ECR에 로그인하고, 빌드한 이미지를 push하세요.

```bash
# 계정 ID 확인
aws sts get-caller-identity --query Account --output text

# ECR 로그인
aws ecr get-login-password --region ap-northeast-2 | \
  docker login --username AWS --password-stdin <계정ID>.dkr.ecr.ap-northeast-2.amazonaws.com

# 이미지 태그
docker tag next-app:latest <계정ID>.dkr.ecr.ap-northeast-2.amazonaws.com/cloud-infra-lab/next-app:latest

# Push
docker push <계정ID>.dkr.ecr.ap-northeast-2.amazonaws.com/cloud-infra-lab/next-app:latest
```

- AWS Console → ECR에서 이미지가 올라갔는지 확인하세요.

### 5단계: Helm으로 EKS에 배포

- values.yaml의 image.repository를 본인의 ECR URL로 수정하세요.

```bash
helm install next-app ./helm/next-app

# Pod 상태 확인
kubectl get pods    # next-app-xxx   Running 확인
```

### 6단계: 테스트

#### 1. port-forward로 로컬에서 접근

```bash
kubectl port-forward svc/next-app 3000:3000
```

#### 2. 메인 페이지 확인

```bash
# 브라우저에서 http://localhost:3000 접속
curl http://localhost:3000
```

#### 3. 인증 API 테스트

```bash
# 헤더 없이 → 401
curl -v http://localhost:3000/api/me

# 헤더 있으면 → 200 + 유저 정보
curl -H "x-user-id: user-123" http://localhost:3000/api/me
```

#### 4. 유저 페이지 확인

```bash
# 브라우저에서 http://localhost:3000/user 접속
```

#### 5. 외부 노출 테스트 (LoadBalancer)

```bash
# Service를 LoadBalancer로 외부에 노출
kubectl expose deployment next-app --name=next-app-external --port=3000 --target-port=3000 --type=LoadBalancer

# EXTERNAL-IP 확인 (1~2분 소요)
kubectl get svc next-app-external

# 브라우저에서 http://<EXTERNAL-IP>:3000 접속
curl -H "x-user-id: user-123" http://<EXTERNAL-IP>:3000/api/me
```

- 이것이 `Client → ELB → Pod` 통신 경로에요. Step 3에서는 Istio Ingress Gateway가 이 역할을 대신해요.

#### 6. 테스트 후 외부 서비스 삭제

```bash
# CLB는 비용이 발생하므로 확인 후 바로 삭제
kubectl delete svc next-app-external
```

#### 7. Pod 로그 확인

```bash
kubectl logs -f deployment/next-app
# 요청이 들어올 때마다 로그가 찍히는지 확인
```

### 7단계: 정리

```bash
# 앱 삭제
helm uninstall next-app

# 인프라 삭제
cd infra
terraform destroy
```

### ⚠️비용 주의⚠️ **EKS 컨트롤 플레인 $0.10/hr + 노드 t3.medium $0.0416/hr × 3. 사용 후 반드시 destroy 해야해요!!!!!!!!!!!!!!!!**

이 단계가 끝나면 Next.js 앱이 Docker 이미지로 패키징되어 ECR에 저장되고, Helm을 통해 EKS 클러스터에 배포된 상태여야 합니다.

`kubectl port-forward`로 localhost에서 앱에 접근하여 동작을 확인한 상태여야 합니다. 아직 외부에서는 접근할 수 없습니다 — Step 3에서 Istio를 통해 외부에 노출합니다.

- 통신 경로

```
# port-forward (개발/디버깅용)
localhost:3000 → (port-forward 터널) → Pod:3000

# LoadBalancer (외부 노출 테스트)
Client → ELB (퍼블릭 서브넷) → Pod:3000
```

- 프로젝트 구조

```
aws-cloud-infra/
├── infra/                  ← Step 1 (Terraform, 제공됨)
│   ├── provider.tf
│   ├── variables.tf
│   ├── vpc.tf
│   ├── eks.tf
│   ├── ecr.tf
│   └── outputs.tf
│
├── app/                    ← Step 2 (직접 작성)
│   ├── package.json
│   ├── src/
│   │   └── app/
│   │       ├── page.tsx           ← 메인 페이지
│   │       ├── user/page.tsx      ← 유저 페이지
│   │       └── api/me/route.ts    ← 인증 API
│   └── Dockerfile
│
└── helm/                   ← Step 2 (직접 작성)
    └── next-app/
        ├── Chart.yaml
        ├── values.yaml
        └── templates/
            ├── deployment.yaml
            └── service.yaml
```
