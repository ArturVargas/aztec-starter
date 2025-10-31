# 🤖 Simple Relayer Instructions

## 📋 Prerequisites

1. **Node.js v22+** (ya configurado)
2. **Aztec Sandbox running**: `aztec start --sandbox`
3. **Environment variables** configuradas en `.env`
4. **PrivacyVault deployed** en Aztec

## 🔧 Setup

### 1. Configurar Variables de Entorno

Copia el archivo `env-template.txt` a `.env`:

```bash
cp env-template.txt .env
```

El archivo `.env` ya contiene todas las direcciones del deployment exitoso. **No necesitas clave privada de Celo** porque el relayer solo lee la blockchain de Celo (no escribe en ella).

### 2. Desplegar PrivacyVault en Aztec

```bash
yarn deploy-vault
```

### 3. Instalar Dependencias

```bash
yarn install
```

## 🚀 Uso del Relayer

### Iniciar el Relayer

```bash
yarn simple-relayer
```

El relayer mostrará:
```
🤖 Initializing Simple Relayer...
✅ Simple Relayer initialized
📍 Aztec PrivacyVault: 0x...
📍 Celo PrivacyVault: 0xA9fDfaBb124b94613d9325CD5B05B0c7f55e4B33
💰 Demo Amount: 10000000000000000000 wei (10 USD)
🪙 Demo Currency: 0x2b6acfd26b6a0e04752db9f5ef9e7be8012a7888dab6542e2f96dca9c4226c31
👂 Listening for verifyUser transactions...
🚀 Starting to listen for verifyUser transactions...
```

### Desde tu Frontend

Llama `verifyUser()` en el contrato de Celo desde tu frontend. El relayer detectará automáticamente la transacción y:

```
🔍 Found transaction to PrivacyVault: 0x...
✅ Detected verifyUser() call in transaction: 0x...
📝 Creating payment request in Aztec PrivacyVault...
   - Amount: 10000000000000000000 wei (10 USD)
   - Currency: 0x2b6acfd26b6a0e04752db9f5ef9e7be8012a7888dab6542e2f96dca9c4226c31
✅ Payment request created successfully
   - Payment ID: 0x...
   - Celo TX: 0x...
   - Block: 12345678
   - Generated Celo Payment ID: 0x...
```

## 🎯 Flujo Completo

1. ✅ **Tu frontend llama `verifyUser()`** en Celo
2. ✅ **El relayer escucha** la transacción automáticamente
3. ✅ **El relayer ejecuta** `create_payment_request` en Aztec con:
   - Amount: 10 USD
   - Currency: `0x2b6acfd26b6a0e04752db9f5ef9e7be8012a7888dab6542e2f96dca9c4226c31`
4. ✅ **Se genera el payment_id**
5. ✅ **Demo termina**

## 🛠️ Comandos Adicionales

### Procesar Transacción Manualmente

```bash
yarn simple-relayer tx 0x1234567890abcdef...
```

### Verificar Conexión con Celo

```bash
yarn test-celo-contract
```

## 🔍 Troubleshooting

### Error: "PRIVACY_VAULT_ADDRESS not set"

Despliega el PrivacyVault primero:

```bash
yarn deploy-vault
```

### Error: "Aztec sandbox not running"

Inicia el sandbox de Aztec:

```bash
aztec start --sandbox
```

### El relayer no detecta transacciones

Verifica que:
1. El relayer esté corriendo
2. La transacción se haya enviado al contrato correcto: `0xA9fDfaBb124b94613d9325CD5B05B0c7f55e4B33`
3. El RPC de Celo esté funcionando

### El relayer se detiene

El relayer se reinicia automáticamente en caso de error. Si se detiene completamente, reinícialo:

```bash
yarn simple-relayer
```

## 📊 Logs Importantes

### Relayer Logs
- `🔍 Found transaction to PrivacyVault`: Detectó transacción
- `✅ Detected verifyUser() call`: Confirmó que es verifyUser
- `📝 Creating payment request`: Creando request en Aztec
- `✅ Payment request created successfully`: ¡Éxito!

## 🎉 ¡Listo!

El relayer está corriendo y escuchando. Solo llama `verifyUser()` desde tu frontend y el relayer hará el resto automáticamente.
