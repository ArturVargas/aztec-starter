import { createLogger, Logger, SponsoredFeePaymentMethod, Fr, AztecAddress } from "@aztec/aztec.js";
import { PrivacyVaultContract } from "../src/artifacts/privacy_vault.PrivacyVault.js";
import { SponsoredFPCContract } from "@aztec/noir-contracts.js/SponsoredFPC";
import { setupPXE } from "../src/utils/setup_pxe.js";
import { getSponsoredFPCInstance } from "../src/utils/sponsored_fpc.js";
import { getAccountFromEnv } from "../src/utils/create_account_from_env.js";
import { getTimeouts } from "../config/config.js";

async function main() {
    let logger: Logger;
    logger = createLogger('aztec:privacy-vault-interaction');
    
    const timeouts = getTimeouts();

    // Setup PXE
    const pxe = await setupPXE();

    // Setup sponsored fee payment
    const sponsoredFPC = await getSponsoredFPCInstance();
    await pxe.registerContract({ instance: sponsoredFPC, artifact: SponsoredFPCContract.artifact });
    const sponsoredPaymentMethod = new SponsoredFeePaymentMethod(sponsoredFPC.address);

    // Get account from environment variables
    const accountManager = await getAccountFromEnv(pxe);
    const wallet = await accountManager.getWallet();

    // Connect to existing PrivacyVault contract
    const contractAddress = process.env.PRIVACY_VAULT_ADDRESS;
    if (!contractAddress) {
        logger.error("Please set PRIVACY_VAULT_ADDRESS environment variable with your deployed contract address");
        return;
    }

    logger.info(`Connecting to PrivacyVault contract at: ${contractAddress}`);
    const privacyVaultContract = await PrivacyVaultContract.at(
        AztecAddress.fromString(contractAddress),
        wallet
    );

    // Test creating a payment request
    logger.info("Creating payment request...");
    const amount = Fr.fromString("100");
    const currency = AztecAddress.fromString(process.env.TOKEN_ADDRESS || "0x0");
    
    const paymentId = await privacyVaultContract.methods.create_payment_request(amount, currency)
        .send({
            from: wallet.getAddress(),
            fee: { paymentMethod: sponsoredPaymentMethod }
        })
        .wait({ timeout: timeouts.txTimeout });
    
    logger.info(`Payment request created with ID: ${paymentId}`);

    // Test requesting a withdraw
    logger.info("Requesting withdraw...");
    const withdrawAmount = Fr.fromString("50");
    
    const withdrawId = await privacyVaultContract.methods.request_withdraw(withdrawAmount)
        .send({
            from: wallet.getAddress(),
            fee: { paymentMethod: sponsoredPaymentMethod }
        })
        .wait({ timeout: timeouts.txTimeout });
    
    logger.info(`Withdraw request created with ID: ${withdrawId}`);

    // Test schedule_mint (only relayer can do this)
    const relayerAddress = process.env.RELAYER_ADDRESS;
    if (relayerAddress) {
        logger.info("Testing schedule_mint as relayer...");
        try {
            // Note: This would require the relayer's wallet
            logger.info("Schedule mint functionality requires relayer wallet - skipping for now");
        } catch (error) {
            logger.error(`Schedule mint failed: ${error}`);
        }
    }

    logger.info("PrivacyVault interaction completed successfully!");
}

main().catch((error) => {
    console.error("Error:", error);
    process.exit(1);
});
