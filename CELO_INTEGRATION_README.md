# Celo-Aztec PrivacyVault Integration

Este proyecto integra un PrivacyVault en Aztec con un contrato de PrivacyVault en Celo Sepolia, permitiendo depósitos privados y verificaciones de identidad.

## 🏗️ Arquitectura

```
Celo Sepolia                    Aztec
┌─────────────────┐            ┌─────────────────┐
│ PrivacyVault    │            │ PrivacyVault    │
│ Contract        │            │ Contract        │
│                 │            │                 │
│ - verifyUser()  │            │ - schedule_mint │
│ - DepositValidated │         │ - request_withdraw │
│   events        │            │ - execute_withdraw │
└─────────────────┘            └─────────────────┘
         │                              │
         │                              │
         ▼                              ▼
┌─────────────────┐            ┌─────────────────┐
│ Relayer         │◄──────────►│ Relayer         │
│ (Celo Side)     │            │ (Aztec Side)    │
│                 │            │                 │
│ - Listen events │            │ - Process mints │
│ - Send cUSD     │            │ - Burn tokens   │
└─────────────────┘            └─────────────────┘
```

## 📋 Contratos

### Celo PrivacyVault
- **Address**: `0xA9fDfaBb124b94613d9325CD5B05B0c7f55e4B33`
- **Network**: Celo Sepolia
- **Functions**:
  - `verifyUser()`: Inicia verificación de identidad
  - `verificationSuccessful()`: Verifica estado de verificación
  - `lastUserAddress()`: Obtiene última dirección verificada

### Aztec PrivacyVault
- **Functions**:
  - `schedule_mint(payment_id)`: Mintea tokens basado en depósito de Celo
  - `request_withdraw(amount)`: Solicita retiro de tokens
  - `execute_withdraw(withdraw_id)`: Ejecuta retiro (solo relayer)

## 🛠️ Scripts Disponibles

### 1. Test de Conexión con Celo
```bash
yarn test-celo-contract
```
Prueba la conexión con el contrato de Celo y lee el estado actual.

### 2. Test de verifyUser
```bash
yarn test-verify-user
```
Prueba la función `verifyUser` del contrato de Celo (modo read-only).

### 3. Simulación de verifyUser
```bash
yarn simulate-verify-user
```
Simula el flujo completo de verificación y depósito.

### 4. Relayer de Celo
```bash
yarn celo-relayer
```
Inicia el relayer que escucha eventos de Celo y procesa depósitos.

### 5. Simulación de Depósito
```bash
yarn simulate-deposit
```
Simula un depósito completo desde Celo hasta Aztec.

## 🔧 Configuración

### Variables de Entorno
Crea un archivo `.env` basado en `celo.env.example`:

```bash
# Celo Configuration
CELO_RPC_URL=https://sepolia-forno.celo-testnet.org
CELO_VAULT_ADDRESS=0xA9fDfaBb124b94613d9325CD5B05B0c7f55e4B33
CELO_RELAYER_PRIVATE_KEY=your_private_key_here

# Aztec Configuration
PRIVACY_VAULT_ADDRESS=your_aztec_vault_address
TOKEN_ADDRESS=your_token_address
```

### Dependencias
- **Viem**: Cliente Ethereum moderno para Celo
- **Aztec.js**: SDK de Aztec para contratos privados

## 🚀 Flujo de Depósito

### 1. Verificación en Celo
```typescript
// Usuario llama verifyUser() en Celo
await celoVault.verifyUser();
```

### 2. Evento DepositValidated
```typescript
// El contrato emite evento con datos del depósito
event DepositValidated(
    address indexed depositor,
    uint256 amount,
    string issuingState,
    string nationality,
    uint256 nullifier
);
```

### 3. Procesamiento por Relayer
```typescript
// Relayer escucha el evento y genera payment_id
const paymentId = keccak256(
    toHex(`${depositor}-${amount}-${nullifier}-${txHash}`)
);
```

### 4. Mint en Aztec
```typescript
// Relayer llama schedule_mint en Aztec
await aztecVault.schedule_mint(paymentId);
```

## 🔄 Flujo de Retiro

### 1. Solicitud de Retiro
```typescript
// Usuario solicita retiro en Aztec
const withdrawId = await aztecVault.request_withdraw(amount);
```

### 2. Procesamiento por Relayer
```typescript
// Relayer escucha evento y procesa retiro
await aztecVault.execute_withdraw(withdrawId);
await sendCusdToDestination(destination, amount);
```

## 🧪 Testing

### Pruebas de Conexión
```bash
# Probar conexión con Celo
yarn test-celo-contract

# Probar función verifyUser
yarn test-verify-user --read-only
```

### Simulaciones
```bash
# Simular flujo completo
yarn simulate-verify-user --simulate-only

# Simular depósito
yarn simulate-deposit
```

## 📊 Eventos Importantes

### Celo Events
- `VerificationCompleted`: Verificación de identidad completada
- `DepositValidated`: Depósito validado y listo para mint

### Aztec Events
- `PaymentRequestCreated`: Solicitud de pago creada
- `MintExecuted`: Tokens minteados exitosamente
- `WithdrawRequested`: Solicitud de retiro
- `WithdrawExecuted`: Retiro ejecutado

## 🔐 Seguridad

### Nullifiers
- Cada depósito genera un nullifier único
- Previene doble gasto y mantiene privacidad
- Generado usando `poseidon2_hash`

### Verificación de Identidad
- Integración con Self.xyz para verificación
- Verificación de país, OFAC, y edad
- Datos almacenados de forma privada

## 🚨 Troubleshooting

### Problemas de Conexión
```bash
# Verificar RPC de Celo
curl -X POST https://sepolia-forno.celo-testnet.org \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

### Problemas de ABI
- Viem tiene limitaciones con tuplas complejas
- Usar logs raw para eventos complejos
- Simplificar ABI cuando sea posible

### Problemas de Gas
```bash
# Verificar gas price
yarn test-verify-user
```

## 📈 Próximos Pasos

1. **Desplegar PrivacyVault en Aztec**
2. **Configurar relayer con private key**
3. **Probar integración completa**
4. **Implementar manejo de errores**
5. **Agregar métricas y monitoreo**

## 🔗 Enlaces Útiles

- [Celo Sepolia Explorer](https://celo-sepolia.blockscout.com/address/0xA9fDfaBb124b94613d9325CD5B05B0c7f55e4B33)
- [Viem Documentation](https://viem.sh/)
- [Aztec Documentation](https://docs.aztec.network/)
- [Self.xyz Documentation](https://docs.self.xyz/)
