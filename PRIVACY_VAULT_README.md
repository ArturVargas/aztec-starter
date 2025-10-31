# PrivacyVault - Sistema de Vault Privado con Aztec

## 🏦 Descripción

PrivacyVault es un sistema de vault privado construido sobre Aztec Protocol que permite:

- **Minting privado de tokens zUSD** basado en depósitos en Celo
- **Withdrawals privados** quemando tokens zUSD y liberando cUSD en Celo
- **Privacidad híbrida** usando nullifiers para ocultar transacciones
- **Gestión de pagos y remesas** con un relayer automatizado

## 🏗️ Arquitectura

### Contratos

1. **PrivacyVault** - Contrato principal que maneja:
   - `create_payment_request()` - Usuarios crean solicitudes de pago
   - `schedule_mint()` - Relayer ejecuta mints basados en depósitos Celo
   - `request_withdraw()` - Usuarios solicitan retiros
   - `execute_withdraw()` - Relayer procesa retiros

2. **zUSD Token** - Token sintético privado (por implementar)

### Componentes

- **Relayer** - Servicio backend que:
  - Escucha depósitos en Celo
  - Ejecuta mints en Aztec
  - Procesa withdraws de Aztec
  - Libera fondos en Celo

## 🚀 Deployment

### 1. Compilar el contrato

```bash
yarn compile
yarn codegen
```

### 2. Deployar PrivacyVault

```bash
# Sandbox local
yarn deploy-vault

# Testnet
yarn deploy-vault::testnet
```

### 3. Configurar variables de entorno

Después del deployment, guarda las direcciones en tu `.env`:

```env
PRIVACY_VAULT_ADDRESS=0x...
ADMIN_ADDRESS=0x...
RELAYER_ADDRESS=0x...
TOKEN_ADDRESS=0x...
SPONSORED_FPC_ADDRESS=0x...
```

## 🔧 Uso

### Interactuar con el contrato

```bash
# Crear payment request y withdraw request
yarn vault-interaction

# Con testnet
yarn vault-interaction::testnet
```

### Ejecutar el relayer

```bash
# Modo listening continuo
yarn relayer

# Procesar payment específico
yarn relayer payment <payment_id>

# Procesar withdraw específico
yarn relayer withdraw <withdraw_id>

# Con testnet
yarn relayer::testnet
```

## 📋 Flujo de trabajo

### 1. Payment Request (Usuario → Aztec)

```typescript
// Usuario crea solicitud de pago
const paymentId = await privacyVault.create_payment_request(amount, currency);
```

### 2. Deposit (Usuario → Celo)

```typescript
// Usuario deposita cUSD en la vault de Celo
// El relayer detecta este evento
```

### 3. Mint (Relayer → Aztec)

```typescript
// Relayer ejecuta mint basado en el depósito
await privacyVault.schedule_mint(paymentId);
```

### 4. Withdraw Request (Usuario → Aztec)

```typescript
// Usuario solicita retiro
const withdrawId = await privacyVault.request_withdraw(amount);
```

### 5. Execute Withdraw (Relayer → Aztec + Celo)

```typescript
// Relayer quema tokens y libera cUSD
await privacyVault.execute_withdraw(withdrawId);
// + envía cUSD al usuario en Celo
```

## 🔒 Privacidad

- **Nullifiers** previenen double-spending
- **Funciones privadas** ocultan detalles de transacciones
- **Relayer** maneja la conexión Celo ↔ Aztec
- **Eventos mínimos** para reducir exposición de datos

## 🛠️ Desarrollo

### Estructura de archivos

```
src/
├── privacy_vault.nr          # Contrato principal
├── artifacts/                # Artifacts generados
│   └── privacy_vault.PrivacyVault.ts
└── test/                     # Tests (por implementar)

scripts/
├── deploy_privacy_vault.ts   # Deployment
├── privacy_vault_interaction.ts # Interacciones
└── relayer.ts               # Servicio relayer
```

### TODOs pendientes

- [ ] Implementar contrato zUSD token
- [ ] Definir eventos para comunicación off-chain
- [ ] Crear tests funcionales
- [ ] Implementar conexión real con Celo
- [ ] Agregar validaciones de balance
- [ ] Implementar manejo de errores robusto

## 🔗 Integración con Celo

El relayer necesita:

1. **Conexión a Celo** - Web3 provider para Celo network
2. **Event listening** - Escuchar depósitos en la vault
3. **Balance management** - Gestionar fondos cUSD
4. **Transaction signing** - Firmar transacciones Celo

## 📊 Monitoreo

- **Logs estructurados** para debugging
- **Eventos Aztec** para tracking de transacciones
- **Métricas de performance** del relayer
- **Alertas** para fallos de procesamiento

## 🚨 Consideraciones de seguridad

- **Validación de amounts** antes de minting
- **Rate limiting** en el relayer
- **Backup y recovery** de claves privadas
- **Auditoría** de transacciones críticas
- **Failover** para alta disponibilidad

## 📈 Escalabilidad

- **Batch processing** de múltiples requests
- **Queue system** para manejar picos de tráfico
- **Database** para persistir estado
- **Load balancing** para múltiples relayers
