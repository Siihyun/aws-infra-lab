# Step 3: 서비스 메시 — Istio로 외부 노출 + 트래픽 관리

## 📖 이해해야 할 내용

### 서비스 메시 (Service Mesh)

- 마이크로서비스들 사이의 통신을 전담하는 인프라 레이어에요.
- 각 Pod에 프록시(Envoy)를 붙여서, 앱 코드 변경 없이 트래픽 관리/보안/관측을 처리해요.
- 참고: https://istio.io/latest/docs/concepts/what-is-istio/

### Istio

- 서비스 메시의 **컨트롤 플레인**이에요.
- 각 Pod에 Envoy 프록시를 sidecar로 자동 주입하고, 이 프록시들을 중앙에서 제어해요.
- 크게 세 가지를 제공해요:
    - **트래픽 관리** — 카나리 배포, 트래픽 분할, 재시도/타임아웃
    - **보안** — 서비스 간 mTLS 자동 적용으로 통신 암호화
    - **관측성** — 분산 트레이싱, 메트릭 수집을 앱 수정 없이 확보

### Envoy

- Istio가 사용하는 **데이터 플레인 프록시**에요.
- 각 Pod에 sidecar 컨테이너로 붙어서 모든 인/아웃바운드 트래픽을 처리해요.
- Istio가 관제탑이라면, Envoy는 각 교차로의 신호등이에요.
- 참고: https://www.envoyproxy.io/

### Istio Ingress Gateway

- 외부 트래픽이 클러스터로 들어오는 진입점이에요.
- `type: LoadBalancer`로 공인 IP를 받아서 외부에서 접근 가능하게 해요.
- VirtualService와 함께 사용해서 트래픽을 어디로 보낼지 결정해요.
- 이 과제에서는 ALB 대신 Istio Ingress Gateway가 외부 진입점 역할을 해요.

### Sidecar Injection

- 네임스페이스에 라벨을 붙이면, 해당 네임스페이스의 모든 Pod에 Envoy가 자동 주입돼요.
- 앱 컨테이너 1개였던 Pod이 앱 + Envoy 2개 컨테이너가 돼요.
- 앱은 Envoy의 존재를 몰라요. iptables가 커널 레벨에서 트래픽을 Envoy로 리다이렉트해요.

### 주요 Istio 리소스

- **Gateway** — 외부에서 들어오는 트래픽의 진입점 정의 (포트, 프로토콜)
- **VirtualService** — 들어온 트래픽을 어느 서비스로 보낼지 라우팅 규칙 정의

## 📦 제공되는 코드

- 이 Step에서는 Istio를 공식 Helm 차트로 설치하고, Gateway/VirtualService YAML을 직접 작성해요.
- 참고 자료:
    - Istio 설치 가이드: https://istio.io/latest/docs/setup/install/helm/
    - Gateway/VirtualService: https://istio.io/latest/docs/reference/config/networking/

## 🔧 실습 내용

### 1단계: Istio 설치

- Helm으로 Istio를 설치하세요.

```bash
# Istio Helm 레포 추가
helm repo add istio https://istio-release.storage.googleapis.com/charts
helm repo update

# istio-base 설치 (CRD)
helm install istio-base istio/base -n istio-system --create-namespace

# istiod 설치 (컨트롤 플레인)
helm install istiod istio/istiod -n istio-system

# Istio Ingress Gateway 설치 (외부 진입점)
helm install istio-ingress istio/gateway -n istio-system
```

- 설치 확인:

```bash
kubectl get pods -n istio-system
# istiod-xxx         Running
# istio-ingress-xxx  Running
```

### 2단계: Sidecar Injection 활성화

- default 네임스페이스에 라벨을 붙여서 sidecar 자동 주입을 활성화하세요.

```bash
kubectl label namespace default istio-injection=enabled
```

- 기존 Pod에 sidecar를 주입하려면 Pod을 재시작해야 해요.

```bash
kubectl rollout restart deployment next-app
```

- sidecar가 붙었는지 확인하세요:

```bash
kubectl get pods
# next-app-xxx   2/2   Running   ← 컨테이너가 1개에서 2개로 변경됨
```

### 3단계: Gateway + VirtualService 작성

- Istio Ingress Gateway를 통해 외부 트래픽을 next-app으로 라우팅하는 설정을 작성하세요.
- helm/next-app/templates/ 에 추가하거나, 별도 YAML로 작성하세요.
- 필요한 리소스:
    - **Gateway** — 포트 80에서 HTTP 트래픽을 받도록 설정
    - **VirtualService** — Gateway로 들어온 트래픽을 next-app 서비스로 전달

### 4단계: 테스트

#### 1. Istio Ingress Gateway 외부 IP 확인

```bash
kubectl get svc istio-ingress -n istio-system
# EXTERNAL-IP 확인 (CLB가 자동 생성됨)
```

#### 2. 브라우저에서 접근

```bash
# 브라우저에서 http://<EXTERNAL-IP> 접속
curl http://<EXTERNAL-IP>
```

#### 3. 인증 API 테스트

```bash
# 헤더 없이 → 401
curl -v http://<EXTERNAL-IP>/api/me

# 헤더 있으면 → 200
curl -H "x-user-id: user-123" http://<EXTERNAL-IP>/api/me
```

#### 4. sidecar 동작 확인

```bash
# Pod의 컨테이너 목록 확인
kubectl describe pod <next-app-pod-name>
# istio-proxy 컨테이너가 있는지 확인

# Envoy 프록시 로그 확인
kubectl logs <next-app-pod-name> -c istio-proxy
# 요청이 Envoy를 거쳐가는 로그가 찍히는지 확인
```

#### 5. 통신 경로 확인

```bash
# istioctl 설치 (아직 안 했다면)
brew install istioctl

# Istio가 제공하는 프록시 상태 확인
istioctl proxy-status

# 특정 Pod의 Envoy 설정 확인
istioctl proxy-config routes <next-app-pod-name>
```

### 5단계: 정리

```bash
# 앱 삭제
helm uninstall next-app

# Istio 삭제
helm uninstall istio-ingress -n istio-system
helm uninstall istiod -n istio-system
helm uninstall istio-base -n istio-system
kubectl delete namespace istio-system

# sidecar injection 라벨 제거
kubectl label namespace default istio-injection-

# 인프라 삭제
cd infra
terraform destroy
```

### ⚠️비용 주의⚠️ **EKS 컨트롤 플레인 $0.10/hr + 노드 t3.medium $0.0416/hr × 3. 사용 후 반드시 destroy 해야해요!!!!!!!!!!!!!!!!**

이 단계가 끝나면 Istio 서비스 메시가 설치되고, 각 Pod에 Envoy sidecar가 자동 주입된 상태여야 합니다.

Istio Ingress Gateway를 통해 외부에서 앱에 접근 가능한 상태여야 합니다. 이전 Step에서 port-forward로만 접근했던 것과 달리, 이제 실제 외부 통신 경로가 완성되었습니다.

- 통신 경로

```
Client
  │
  ▼
CLB (자동 생성, 퍼블릭 서브넷)
  │
  ▼
Istio Ingress Gateway (istio-system 네임스페이스)
  │
  │ Gateway: 포트 80 수신
  │ VirtualService: next-app 서비스로 라우팅
  │
  ▼
next-app Pod
  ┌─────────────────────────┐
  │ istio-proxy (Envoy)     │ ← sidecar, 트래픽을 가로채서 처리
  │         │               │
  │         ▼               │
  │    next-app 컨테이너     │
  │    ├ GET /       → 메인 페이지
  │    ├ GET /user   → 유저 페이지
  │    └ GET /api/me → 헤더 체크
  └─────────────────────────┘
```

- Step 2 → Step 3 변화

```
Step 2: localhost → (port-forward) → Pod
Step 3: Client → CLB → Istio GW → istio-proxy → Pod
                                    ↑
                          이제 모든 트래픽이 Envoy를 거침
                          (앱 코드 변경 없이 메시에 편입)
```
