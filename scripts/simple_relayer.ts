import { createLogger, Logger, SponsoredFeePaymentMethod, Fr, AztecAddress } from "@aztec/aztec.js";
import { PrivacyVaultContract } from "../src/artifacts/PrivacyVaultContract.PrivacyVaultContract";
import { SponsoredFPCContract } from "@aztec/noir-contracts.js/SponsoredFPC";
import { setupPXE } from "../src/utils/setup_pxe.js";
import { getSponsoredFPCInstance } from "../src/utils/sponsored_fpc.js";
import { getAccountFromEnv } from "../src/utils/create_account_from_env.js";
import { getTimeouts } from "../config/config.js";
import { createServer } from 'http';

// Viem imports
import { 
    createPublicClient, 
    http, 
    parseAbi, 
    type Address, 
    type Hash,
    keccak256,
    toHex
} from 'viem';
import { celoAlfajores } from 'viem/chains';

// Hardcoded values for demo
const CELO_VAULT_ADDRESS = "0xA9fDfaBb124b94613d9325CD5B05B0c7f55e4B33" as Address;
const CELO_RPC_URL = "https://celo-sepolia.drpc.org";
const DEMO_AMOUNT = "10000000000000000000"; // 10 USD in wei (18 decimals)
const DEMO_CURRENCY = "0x18de80e7a650e8931af67869ba176320a3e914c19552c6b1a91fa55c71d94f11";
const HTTP_PORT = process.env.RELAYER_PORT ? parseInt(process.env.RELAYER_PORT) : 3001;

class SimpleRelayer {
    private logger: Logger;
    private pxe: any;
    private privacyVaultContract: any;
    private relayerWallet: any;
    private sponsoredPaymentMethod!: SponsoredFeePaymentMethod;
    private isRunning: boolean = false;
    private celoClient: any;
    private lastProcessedBlock: bigint = 0n;
    private lastPaymentId: string | null = null;
    private httpServer: any = null;

    constructor() {
        this.logger = createLogger('aztec:simple-relayer');
    }

    async initialize() {
        this.logger.info('🤖 Initializing Simple Relayer...');
        
        const timeouts = getTimeouts();

        // Setup Aztec PXE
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

        // Setup Celo connection
        this.celoClient = createPublicClient({
            chain: celoAlfajores,
            transport: http(CELO_RPC_URL),
        });

        // Get current block number
        this.lastProcessedBlock = await this.celoClient.getBlockNumber();
        this.logger.info(`📦 Starting from block: ${this.lastProcessedBlock}`);

        this.logger.info(`✅ Simple Relayer initialized`);
        this.logger.info(`📍 Aztec PrivacyVault: ${contractAddress}`);
        this.logger.info(`📍 Celo PrivacyVault: ${CELO_VAULT_ADDRESS}`);
        this.logger.info(`💰 Demo Amount: ${DEMO_AMOUNT} wei (10 USD)`);
        this.logger.info(`🪙 Demo Currency: ${DEMO_CURRENCY}`);
        this.logger.info(`👂 Listening for ANY transactions to PrivacyVault...`);
        
        // Start HTTP server for payment ID endpoint
        this.startHttpServer();
    }
    
    private startHttpServer() {
        this.httpServer = createServer((req, res) => {
            // Set CORS headers
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Content-Type', 'application/json');
            
            if (req.method === 'GET' && req.url === '/payment-id') {
                const response = {
                    paymentId: this.lastPaymentId,
                    status: this.lastPaymentId ? 'success' : 'no_payment_created_yet'
                };
                
                res.statusCode = 200;
                res.end(JSON.stringify(response));
                this.logger.info(`📡 GET /payment-id - Payment ID: ${this.lastPaymentId || 'none'}`);
            } else if (req.method === 'GET' && req.url === '/') {
                res.statusCode = 200;
                res.end(JSON.stringify({ 
                    service: 'Simple Relayer API',
                    endpoints: {
                        '/payment-id': 'GET - Returns the last generated payment ID'
                    }
                }));
            } else {
                res.statusCode = 404;
                res.end(JSON.stringify({ error: 'Not found' }));
            }
        });
        
        this.httpServer.listen(HTTP_PORT, () => {
            this.logger.info(`🌐 HTTP server listening on port ${HTTP_PORT}`);
            this.logger.info(`   - GET http://localhost:${HTTP_PORT}/payment-id - Get last payment ID`);
        });
    }

    async startListening() {
        this.logger.info('🚀 Starting to listen for ANY transactions to PrivacyVault...');
        this.isRunning = true;

        while (this.isRunning) {
            try {
                await this.checkForNewTransactions();
                await new Promise(resolve => setTimeout(resolve, 3000)); // Check every 3 seconds
            } catch (error) {
                this.logger.error(`❌ Error in monitoring loop: ${error}`);
                await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds on error
            }
        }
    }

    private async checkForNewTransactions() {
        try {
            const currentBlock = await this.celoClient.getBlockNumber();
            
            if (currentBlock > this.lastProcessedBlock) {
                this.logger.info(`🔍 Checking blocks ${this.lastProcessedBlock + 1n} to ${currentBlock}`);
                
                // Check each new block
                for (let blockNum = this.lastProcessedBlock + 1n; blockNum <= currentBlock; blockNum++) {
                    await this.processBlock(blockNum);
                }
                
                this.lastProcessedBlock = currentBlock;
            }
        } catch (error) {
            this.logger.error(`❌ Error checking for new transactions: ${error}`);
        }
    }

    private async processBlock(blockNumber: bigint) {
        try {
            const block = await this.celoClient.getBlock({ 
                blockNumber,
                includeTransactions: true 
            });

            if (!block.transactions) return;

            // Check each transaction in the block
            for (const tx of block.transactions) {
                if (typeof tx === 'object' && tx.to && tx.to.toLowerCase() === CELO_VAULT_ADDRESS.toLowerCase()) {
                    await this.processTransaction(tx as any, blockNumber);
                }
            }
        } catch (error) {
            this.logger.error(`❌ Error processing block ${blockNumber}: ${error}`);
        }
    }

    private async processTransaction(tx: any, blockNumber: bigint) {
        try {
            this.logger.info(`🔍 Found transaction to PrivacyVault: ${tx.hash}`);
            this.logger.info(`   - Block: ${blockNumber}`);
            this.logger.info(`   - From: ${tx.from}`);
            this.logger.info(`   - To: ${tx.to}`);
            this.logger.info(`   - Input: ${tx.input}`);

            // Process ANY transaction to the PrivacyVault contract
            this.logger.info(`✅ Processing transaction to PrivacyVault: ${tx.hash}`);
            await this.processAnyTransaction(tx.hash, blockNumber);
            
        } catch (error) {
            this.logger.error(`❌ Error processing transaction ${tx.hash}: ${error}`);
        }
    }

    private async processAnyTransaction(txHash: Hash, blockNumber: bigint) {
        this.logger.info(`💰 Processing transaction to PrivacyVault: ${txHash}`);
        
        try {
            // Create payment request in Aztec with hardcoded values
            await this.createPaymentRequestInAztec(txHash, blockNumber);
            
            this.logger.info(`✅ Successfully processed transaction: ${txHash}`);
            
        } catch (error) {
            this.logger.error(`❌ Failed to process transaction ${txHash}: ${error}`);
        }
    }

    private async createPaymentRequestInAztec(txHash: Hash, blockNumber: bigint) {
        this.logger.info(`📝 Creating payment request in Aztec PrivacyVault...`);
        
        try {
            // Convert hardcoded values to Aztec types
            const amount = Fr.fromString(DEMO_AMOUNT);
            const currency = AztecAddress.fromString(DEMO_CURRENCY);
            
            this.logger.info(`   - Amount: ${DEMO_AMOUNT} wei (10 USD)`);
            this.logger.info(`   - Currency: ${DEMO_CURRENCY}`);
            
            // Create payment request
            const paymentId = await this.privacyVaultContract.methods.create_payment_request(amount, currency)
                .send({
                    from: this.relayerWallet.getAddress(),
                    fee: { paymentMethod: this.sponsoredPaymentMethod }
                })
                .wait();
            
            // Store the last payment ID
            this.lastPaymentId = paymentId.toString();
            
            this.logger.info(`✅ Payment request created successfully`);
            this.logger.info(`   - Payment ID: ${this.lastPaymentId}`);
            this.logger.info(`   - Celo TX: ${txHash}`);
            this.logger.info(`   - Block: ${blockNumber}`);
            
            // Generate the same payment_id that would be generated by the Celo event
            const celoPaymentId = this.generatePaymentIdFromCeloTx(txHash, blockNumber);
            this.logger.info(`   - Generated Celo Payment ID: ${celoPaymentId}`);
            
        } catch (error) {
            this.logger.error(`❌ Failed to create payment request: ${error}`);
            throw error;
        }
    }

    private generatePaymentIdFromCeloTx(txHash: Hash, blockNumber: bigint): string {
        // Generate deterministic payment_id based on Celo transaction
        const input = `${txHash}-${blockNumber}-${DEMO_AMOUNT}-${DEMO_CURRENCY}`;
        return keccak256(toHex(input));
    }

    stop() {
        this.logger.info('🛑 Stopping Simple Relayer...');
        this.isRunning = false;
        
        // Close HTTP server
        if (this.httpServer) {
            this.httpServer.close(() => {
                this.logger.info('🌐 HTTP server closed');
            });
        }
    }

    // Utility method for manual testing
    async manualProcessTransaction(txHash: Hash) {
        this.logger.info(`🔍 Manually processing transaction: ${txHash}`);
        
        try {
            const tx = await this.celoClient.getTransaction({ hash: txHash });
            const receipt = await this.celoClient.getTransactionReceipt({ hash: txHash });
            
            this.logger.info(`📊 Transaction details:`);
            this.logger.info(`   - From: ${tx.from}`);
            this.logger.info(`   - To: ${tx.to}`);
            this.logger.info(`   - Block: ${receipt.blockNumber}`);
            this.logger.info(`   - Status: ${receipt.status}`);
            
            if (tx.to && tx.to.toLowerCase() === CELO_VAULT_ADDRESS.toLowerCase()) {
                await this.processTransaction(tx, receipt.blockNumber);
            } else {
                this.logger.warn(`⚠️  Transaction ${txHash} is not to PrivacyVault contract`);
            }
            
        } catch (error) {
            this.logger.error(`❌ Error processing transaction ${txHash}: ${error}`);
        }
    }
}

// Main execution
async function main() {
    const relayer = new SimpleRelayer();
    
    try {
        await relayer.initialize();
        
        // Check command line arguments
        const args = process.argv.slice(2);
        if (args.length > 0) {
            const command = args[0];
            
            switch (command) {
                case 'tx':
                    const txHash = args[1] as Hash;
                    if (txHash) {
                        await relayer.manualProcessTransaction(txHash);
                    } else {
                        console.log('Usage: yarn simple-relayer tx <tx_hash>');
                    }
                    break;
                default:
                    console.log('Usage: yarn simple-relayer [tx <tx_hash> | listen]');
            }
        } else {
            // Start continuous listening
            await relayer.startListening();
        }
        
    } catch (error) {
        console.error('Simple relayer failed:', error);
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
    console.error('Simple relayer error:', error);
    process.exit(1);
});
