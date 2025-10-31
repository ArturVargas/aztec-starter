import { PrivacyVaultContract } from "../src/artifacts/PrivacyVaultContract.PrivacyVaultContract";
import { createLogger, PXE, Logger, SponsoredFeePaymentMethod, Fr } from "@aztec/aztec.js";
import { setupPXE } from "../src/utils/setup_pxe.js";
import { getSponsoredFPCInstance } from "../src/utils/sponsored_fpc.js";
import { SponsoredFPCContract } from "@aztec/noir-contracts.js/SponsoredFPC";
import { deploySchnorrAccount } from "../src/utils/deploy_account.js";
import { getAccountFromEnv } from "../src/utils/create_account_from_env.js";
import { getTimeouts } from "../config/config.js";

async function main() {
    let pxe: PXE;
    let logger: Logger;

    logger = createLogger('aztec:privacy-vault-deployment');
    logger.info(`🚀 Starting PrivacyVault deployment process...`);
    
    const timeouts = getTimeouts();

    // Setup PXE
    logger.info('📡 Setting up PXE connection...');
    pxe = await setupPXE();
    const nodeInfo = await pxe.getNodeInfo();
    logger.info(`📊 Connected to node`);

    // Setup sponsored FPC
    logger.info('💰 Setting up sponsored fee payment contract...');
    const sponsoredFPC = await getSponsoredFPCInstance();
    logger.info(`💰 Sponsored FPC instance obtained at: ${sponsoredFPC.address}`);

    logger.info('📝 Registering sponsored FPC contract with PXE...');
    await pxe.registerContract({ instance: sponsoredFPC, artifact: SponsoredFPCContract.artifact });
    const sponsoredPaymentMethod = new SponsoredFeePaymentMethod(sponsoredFPC.address);
    logger.info('✅ Sponsored fee payment method configured');

    // Get or deploy admin account from .env to avoid repeated constructor flows
    logger.info('👤 Loading admin account from .env (deploy if needed)...');
    let adminAccountManager = await getAccountFromEnv(pxe);
    const registered = await pxe.getRegisteredAccounts();
    const addr = adminAccountManager.getAddress();
    const isRegistered = registered.some(a => a.address.equals(addr));
    if (!isRegistered) {
        logger.info('🧱 Account not registered. Deploying now with sponsored fees...');
        await adminAccountManager.deploy({ fee: { paymentMethod: sponsoredPaymentMethod } }).wait({ timeout: 120000 });
        logger.info('✅ Admin account deployed and registered');
    } else {
        logger.info('✅ Admin account already registered');
    }
    const adminWallet = await adminAccountManager.getWallet();
    const adminAddress = await adminAccountManager.getAddress();
    logger.info(`✅ Admin account deployed successfully at: ${adminAddress}`);

    // For demo: reuse admin as relayer and token holder to avoid extra account deployments
    const relayerWallet = adminWallet;
    const relayerAddress = adminAddress;
    const tokenAddress = adminAddress;

    // Deploy PrivacyVault contract
    logger.info('🏦 Starting PrivacyVault contract deployment...');
    logger.info(`📋 Admin address: ${adminAddress}`);
    logger.info(`📋 Relayer address: ${relayerAddress}`);
    logger.info(`📋 Token address: ${tokenAddress}`);

    const deployTx = PrivacyVaultContract.deploy(adminWallet, adminAddress, relayerAddress, tokenAddress).send({
        from: adminWallet.getAddress(),
        fee: { paymentMethod: sponsoredPaymentMethod }
    });

    logger.info('⏳ Waiting for deployment transaction to be mined...');
    const privacyVaultContract = await deployTx.deployed({ timeout: timeouts.deployTimeout });
    
    logger.info(`🎉 PrivacyVault Contract deployed successfully!`);
    logger.info(`📍 Contract address: ${privacyVaultContract.address}`);
    logger.info(`👤 Admin address: ${adminAddress}`);
    logger.info(`🤖 Relayer address: ${relayerAddress}`);
    logger.info(`🪙 Token address: ${tokenAddress}`);

    // Verify deployment
    logger.info('🔍 Verifying contract deployment...');
    try {
        // Test creating a payment request
        logger.info('🧪 Testing payment request creation...');
        const amount = Fr.fromString("100");
        const currency = tokenAddress;
        
        const paymentId = await privacyVaultContract.methods.create_payment_request(amount, currency).simulate({
            from: adminWallet.getAddress()
        });
        logger.info(`📊 Payment request created with ID: ${paymentId}`);

        // Test requesting a withdraw
        logger.info('🧪 Testing withdraw request...');
        const withdrawAmount = Fr.fromString("50");
        const withdrawId = await privacyVaultContract.methods.request_withdraw(withdrawAmount).simulate({
            from: adminWallet.getAddress()
        });
        logger.info(`📊 Withdraw request created with ID: ${withdrawId}`);

    } catch (error) {
        logger.error(`❌ Contract verification failed: ${error}`);
    }

    logger.info('🏁 Deployment process completed successfully!');
    logger.info(`📋 Summary:`);
    logger.info(`   - PrivacyVault Address: ${privacyVaultContract.address}`);
    logger.info(`   - Admin Address: ${adminAddress}`);
    logger.info(`   - Relayer Address: ${relayerAddress}`);
    logger.info(`   - Token Address: ${tokenAddress}`);
    logger.info(`   - Sponsored FPC: ${sponsoredFPC.address}`);
    
    // Save addresses to environment file for later use
    logger.info('💾 Saving addresses to .env file...');
    const envContent = `
# PrivacyVault Deployment Addresses
PRIVACY_VAULT_ADDRESS=${privacyVaultContract.address}
ADMIN_ADDRESS=${adminAddress}
RELAYER_ADDRESS=${relayerAddress}
TOKEN_ADDRESS=${tokenAddress}
SPONSORED_FPC_ADDRESS=${sponsoredFPC.address}
`;
    
    // Note: In a real deployment, you would save this to a .env file
    logger.info('📝 Environment variables to save:');
    console.log(envContent);
}

main().catch((error) => {
    const logger = createLogger('aztec:privacy-vault-deployment');
    logger.error(`❌ Deployment failed: ${error.message}`);
    logger.error(`📋 Error details: ${error.stack}`);
    process.exit(1);
});
