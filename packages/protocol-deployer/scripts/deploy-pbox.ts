import { ethers } from "ethers";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

// Load environment variables aggressively across the workspace
const paths = [
    path.join(__dirname, "../.env"),
    path.join(__dirname, "../../.env"),
    path.join(__dirname, "../../../.env"),
    path.join(__dirname, "../../../apps/dashboard/.env"),
];

paths.forEach(p => {
    if (fs.existsSync(p)) dotenv.config({ path: p });
});

const CLIENT_ID = process.env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID;
const chainId = Number(process.env.PBOX_CHAIN_ID || 8453);
const defaultRpc =
    chainId === 8453
        ? 'https://mainnet.base.org'
        : chainId === 84532
          ? 'https://sepolia.base.org'
          : chainId === 11155111
            ? 'https://ethereum-sepolia-rpc.publicnode.com'
            : '';

const RPC_URL =
    process.env.PBOX_RPC_URL ||
    (chainId === 8453 && CLIENT_ID
        ? `https://${chainId}.rpc.thirdweb.com/${CLIENT_ID}`
        : (chainId === 8453 && process.env.BASE_RPC_URL) || defaultRpc);

if (!RPC_URL) {
    throw new Error(`RPC no configurado para PBOX_CHAIN_ID=${chainId}; define PBOX_RPC_URL`);
}

console.log(`📡 Using chain ${chainId} RPC: ${RPC_URL}`);

const PRIVATE_KEY = process.env.PANDORA_ORACLE_PRIVATE_KEY || process.env.PROTOCOL_ADMIN_PRIVATE_KEY;

if (!PRIVATE_KEY) {
    console.error("❌ PANDORA_ORACLE_PRIVATE_KEY not set in .env (Checked local, root, and dashboard)");
    process.exit(1);
} else {
    console.log('🔑 Private Key found (value redacted)');
}

// Path to artifact 
const HARDHAT_ARTIFACT_PATH = path.join(__dirname, "../artifacts/contracts/core/PBOXToken.sol/PBOXToken.json");

async function main() {
    console.log(`🚀 Deploying PBOXToken to chain ${chainId}...`);

    const provider = new ethers.providers.JsonRpcProvider(RPC_URL);
    const wallet = new ethers.Wallet(PRIVATE_KEY!, provider);
    console.log(`👤 Deployer Wallet: ${wallet.address}`);

    // Ethers v6 syntax natively supported in Hardhat environment here because package.json might have ^6 or ^5.
    // The previous script used v6 formatEther, let's keep it safe.
    let balance;
    try {
        balance = await provider.getBalance(wallet.address);
        // Ethers v5 fallback natively directly
        console.log(`💰 Balance: ${ethers.utils.formatEther(balance)} ETH`);
    } catch (e) {
        console.log(`💰 Balance Check Failed`);
    }

    if (!fs.existsSync(HARDHAT_ARTIFACT_PATH)) {
        throw new Error("❌ Artifact not found. Run `npx hardhat compile` first.");
    }

    const { abi, bytecode } = JSON.parse(fs.readFileSync(HARDHAT_ARTIFACT_PATH, "utf8"));
    if (!bytecode || bytecode === "0x") {
        throw new Error("Artifact sin bytecode; recompila PBOXToken antes de desplegar");
    }
    const Factory = new ethers.ContractFactory(abi, bytecode, wallet);

    // PBOX Constructor arguments: _factory, _rootTreasury, admin.
    // En testnet se pueden dejar en el deployer; en mainnet usar multisig/tesorería.
    const factoryAddress = process.env.PBOX_FACTORY_ADDRESS || wallet.address;
    const rootTreasury = process.env.PBOX_ROOT_TREASURY_ADDRESS || process.env.ROOT_TREASURY_ADDRESS || wallet.address;
    const admin = process.env.PBOX_ADMIN_ADDRESS || wallet.address;
    const minterAddress = process.env.PBOX_MINTER_ADDRESS;
    const dryRun = process.env.PBOX_DRY_RUN === '1' || process.env.PBOX_DRY_RUN === 'true';

    if (chainId === 8453) {
        const missing = [
            !process.env.PBOX_ADMIN_ADDRESS && 'PBOX_ADMIN_ADDRESS',
            !(process.env.PBOX_ROOT_TREASURY_ADDRESS || process.env.ROOT_TREASURY_ADDRESS) && 'PBOX_ROOT_TREASURY_ADDRESS',
            !process.env.PBOX_FACTORY_ADDRESS && 'PBOX_FACTORY_ADDRESS',
            !minterAddress && 'PBOX_MINTER_ADDRESS',
        ].filter(Boolean);
        if (missing.length > 0 && !dryRun) {
            throw new Error(
                `Mainnet requiere configuración explícita (no usar deployer como admin): falta ${missing.join(', ')}`,
            );
        }
        if (missing.length > 0) {
            console.warn(`⚠️ DRY-RUN mainnet con defaults; faltaría: ${missing.join(', ')}`);
        }
    }

    console.log(`📦 Deploying with Factory: ${factoryAddress}, Treasury: ${rootTreasury}, Admin: ${admin}, Minter: ${minterAddress || '(deployer)'}`);

    if (dryRun) {
        const deployTx = Factory.getDeployTransaction(factoryAddress, rootTreasury, admin);
        const estimate = await provider.estimateGas({ ...deployTx, from: wallet.address });
        const gasPrice = await provider.getGasPrice();
        const cost = estimate.mul(gasPrice);
        const balance = await provider.getBalance(wallet.address);
        console.log(JSON.stringify({
            dryRun: true,
            chainId,
            deployer: wallet.address,
            factory: factoryAddress,
            rootTreasury,
            admin,
            minter: minterAddress || null,
            estimatedGas: estimate.toString(),
            gasPriceWei: gasPrice.toString(),
            estimatedCostEth: ethers.utils.formatEther(cost),
            balanceEth: ethers.utils.formatEther(balance),
            sufficientBalance: balance.gte(cost),
        }, null, 2));
        return;
    }

    const contract = await Factory.deploy(factoryAddress, rootTreasury, admin);

    // Support ethers v5 and v6 wait methods
    if (contract.waitForDeployment) {
        await contract.waitForDeployment(); // v6
    } else {
        await contract.deployed(); // v5
    }

    const address = contract.address || await contract.getAddress();

    console.log(`✅ PBOXToken successfully deployed at: ${address}`);

    // Opcional: otorgar MINTER_ROLE a un worker dedicado (no usar la llave admin como minter).
    if (minterAddress) {
        if (!ethers.utils.isAddress(minterAddress)) {
            throw new Error(`PBOX_MINTER_ADDRESS inválida: ${minterAddress}`);
        }
        const minterRole = ethers.utils.id('MINTER_ROLE');
        const hasRole = await contract.hasRole(minterRole, minterAddress);
        if (!hasRole) {
            const grantTx = await contract.grantRole(minterRole, minterAddress);
            if (grantTx.wait) await grantTx.wait();
            console.log(`✅ MINTER_ROLE otorgado a ${minterAddress}`);
        } else {
            console.log(`ℹ️ ${minterAddress} ya tiene MINTER_ROLE`);
        }
    }

    console.log("\n⚠️ IMPORTANT: Update your .env or Config with this address!");
    console.log(`PBOX_TOKEN_ADDRESS=${address}`);
    console.log(`PBOX_CHAIN_ID=${chainId}`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
