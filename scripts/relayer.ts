import { createLogger, Logger, SponsoredFeePaymentMethod, Fr, AztecAddress } from "@aztec/aztec.js";
import { PrivacyVaultContract } from "../src/artifacts/privacy_vault.PrivacyVault.js";
import { SponsoredFPCContract } from "@aztec/noir-contracts.js/SponsoredFPC";
import { setupPXE } from "../src/utils/setup_pxe.js";
import { getSponsoredFPCInstance } from "../src/utils/sponsored_fpc.js";
import { getAccountFromEnv } from "../src/utils/create_account_from_env.js";
import { getTimeouts } from "../config/config.js";

class PrivacyVaultRelayer {
    private logger: Logger;
    private pxe: any;
    private privacyVaultContract: any;
    private relayerWallet: any;
    private sponsoredPaymentMethod: SponsoredFeePaymentMethod;
    private isRunning: boolean = false;

    constructor() {
        this.logger = createLogger('aztec:privacy-vault-relayer');
    }

    async initialize() {
        this.logger.info('🤖 Initializing PrivacyVault Relayer...');
        
        const timeouts = getTimeouts();

        // Setup PXE
        this.pxe = await setupPXE();

        // Setup sponsored fee payment
        const sponsoredFPC = await getSponsoredFPCInstance();
        await this.pxe.registerContract({ instance: sponsoredFPC, artifact: SponsoredFPCContract.artifact });
        this.sponsoredPaymentMethod = new SponsoredFeePaymentMethod(sponsoredFPC.address);

        // Get relayer account from environment variables
        const accountManager = await getAccountFromEnv(this.pxe);
        this.relayerWallet = await accountManager.getWallet();

        // Connect to PrivacyVault contract
        const contractAddress = process.env.PRIVACY_VAULT_ADDRESS;
        if (!contractAddress) {
            throw new Error("Please set PRIVACY_VAULT_ADDRESS environment variable");
        }

        this.privacyVaultContract = await PrivacyVaultContract.at(
            AztecAddress.fromString(contractAddress),
            this.relayerWallet
        );

        this.logger.info(`✅ Relayer initialized and connected to PrivacyVault at: ${contractAddress}`);
    }

    async processPaymentRequest(paymentId: string) {
        this.logger.info(`💰 Processing payment request: ${paymentId}`);
        
        try {
            // In a real implementation, this would:
            // 1. Check Celo for the corresponding deposit
            // 2. Verify the payment amount and currency
            // 3. Call schedule_mint on the PrivacyVault
            
            const paymentIdField = Fr.fromString(paymentId);
            
            // For now, just simulate the schedule_mint call
            this.logger.info(`📝 Calling schedule_mint for payment ID: ${paymentId}`);
            
            // Note: This would require the actual implementation of schedule_mint
            // await this.privacyVaultContract.methods.schedule_mint(paymentIdField)
            //     .send({
            //         from: this.relayerWallet.getAddress(),
            //         fee: { paymentMethod: this.sponsoredPaymentMethod }
            //     })
            //     .wait();
            
            this.logger.info(`✅ Payment request ${paymentId} processed successfully`);
            
        } catch (error) {
            this.logger.error(`❌ Failed to process payment request ${paymentId}: ${error}`);
        }
    }

    async processWithdrawRequest(withdrawId: string) {
        this.logger.info(`💸 Processing withdraw request: ${withdrawId}`);
        
        try {
            // In a real implementation, this would:
            // 1. Verify the withdraw request exists and is pending
            // 2. Check the user's balance
            // 3. Call execute_withdraw on the PrivacyVault
            // 4. Send the corresponding amount to Celo
            
            const withdrawIdField = Fr.fromString(withdrawId);
            
            // For now, just simulate the execute_withdraw call
            this.logger.info(`📝 Calling execute_withdraw for withdraw ID: ${withdrawId}`);
            
            // Note: This would require the actual implementation of execute_withdraw
            // await this.privacyVaultContract.methods.execute_withdraw(withdrawIdField)
            //     .send({
            //         from: this.relayerWallet.getAddress(),
            //         fee: { paymentMethod: this.sponsoredPaymentMethod }
            //     })
            //     .wait();
            
            this.logger.info(`✅ Withdraw request ${withdrawId} processed successfully`);
            
        } catch (error) {
            this.logger.error(`❌ Failed to process withdraw request ${withdrawId}: ${error}`);
        }
    }

    async startListening() {
        this.logger.info('👂 Starting relayer event listening...');
        this.isRunning = true;

        // In a real implementation, this would:
        // 1. Listen to Celo events for deposits
        // 2. Listen to Aztec events for payment requests and withdraw requests
        // 3. Process them accordingly

        while (this.isRunning) {
            try {
                // Simulate listening for events
                this.logger.info('🔍 Checking for new events...');
                
                // Here you would implement actual event listening
                // For example:
                // const events = await this.pxe.getPublicEvents(...);
                // const celoEvents = await this.celoProvider.getLogs(...);
                
                // Simulate some processing
                await new Promise(resolve => setTimeout(resolve, 5000));
                
            } catch (error) {
                this.logger.error(`❌ Error in event listening: ${error}`);
                await new Promise(resolve => setTimeout(resolve, 10000)); // Wait before retrying
            }
        }
    }

    stop() {
        this.logger.info('🛑 Stopping relayer...');
        this.isRunning = false;
    }

    // Utility method to manually process a payment request
    async manualProcessPayment(paymentId: string) {
        await this.processPaymentRequest(paymentId);
    }

    // Utility method to manually process a withdraw request
    async manualProcessWithdraw(withdrawId: string) {
        await this.processWithdrawRequest(withdrawId);
    }
}

// Main execution
async function main() {
    const relayer = new PrivacyVaultRelayer();
    
    try {
        await relayer.initialize();
        
        // Check if we should process specific requests from command line
        const args = process.argv.slice(2);
        if (args.length > 0) {
            const command = args[0];
            const id = args[1];
            
            switch (command) {
                case 'payment':
                    if (id) {
                        await relayer.manualProcessPayment(id);
                    } else {
                        console.log('Usage: yarn relayer payment <payment_id>');
                    }
                    break;
                case 'withdraw':
                    if (id) {
                        await relayer.manualProcessWithdraw(id);
                    } else {
                        console.log('Usage: yarn relayer withdraw <withdraw_id>');
                    }
                    break;
                default:
                    console.log('Usage: yarn relayer [payment <id> | withdraw <id> | listen]');
            }
        } else {
            // Start continuous listening
            await relayer.startListening();
        }
        
    } catch (error) {
        console.error('Relayer failed:', error);
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Received SIGINT, shutting down gracefully...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🛑 Received SIGTERM, shutting down gracefully...');
    process.exit(0);
});

main().catch((error) => {
    console.error('Relayer error:', error);
    process.exit(1);
});
