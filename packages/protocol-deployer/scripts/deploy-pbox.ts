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

/**
 * Gas price legacy explícito (baseFee*2 + margen mínimo). Evita que ethers
 * tome el priority fee inflado del RPC (p.ej. 1.5 gwei en Alchemy Base) y la
 * transacción exceda el balance operativo del deployer.
 */
async function resolveDeployGasPrice(provider: ethers.providers.Provider): Promise<ethers.BigNumber> {
    const block = await provider.getBlock('latest').catch(() => null);
    const baseFee = ethers.BigNumber.from((block as any)?.baseFeePerGas || 0);
    const minGasPrice = ethers.utils.parseUnits('0.001', 'gwei');
    const gasPrice = baseFee.mul(2).add(ethers.utils.parseUnits('0.001', 'gwei'));
    return gasPrice.gt(minGasPrice) ? gasPrice : minGasPrice;
}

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
    const finalAdmin = process.env.PBOX_ADMIN_ADDRESS || wallet.address;
    const minterAddress = process.env.PBOX_MINTER_ADDRESS;
    const dryRun = process.env.PBOX_DRY_RUN === '1' || process.env.PBOX_DRY_RUN === 'true';

    // Si el admin final es un multisig/Safe, desplegamos con el deployer como
    // admin temporal (necesario para otorgar MINTER_ROLE y transferir roles en
    // el mismo script) y LUEGO renunciamos a sus roles. El admin final nunca
    // necesita firmar el deploy.
    const constructorAdmin = wallet.address;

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
        if (
            !dryRun &&
            finalAdmin.toLowerCase() === wallet.address.toLowerCase()
        ) {
            throw new Error('Mainnet requiere PBOX_ADMIN_ADDRESS distinto del deployer (multisig/Safe)');
        }
    }

    console.log(`📦 Deploying with Factory: ${factoryAddress}, Treasury: ${rootTreasury}, Admin final: ${finalAdmin}, Constructor admin temporal: ${constructorAdmin}, Minter: ${minterAddress || '(deployer)'}`);

    if (dryRun) {
        const deployTx = Factory.getDeployTransaction(factoryAddress, rootTreasury, constructorAdmin);
        const estimate = await provider.estimateGas({ ...deployTx, from: wallet.address });
        const gasPrice = await resolveDeployGasPrice(provider);
        const cost = estimate.mul(gasPrice);
        const balance = await provider.getBalance(wallet.address);
        // Estimación adicional conservadora: grant MINTER + 2 roles admin + 2 renounces (~5 tx * 60k gas)
        const rolesExtraGas = ethers.BigNumber.from(300000);
        const totalCost = estimate.add(rolesExtraGas).mul(gasPrice);
        console.log(JSON.stringify({
            dryRun: true,
            chainId,
            deployer: wallet.address,
            factory: factoryAddress,
            rootTreasury,
            admin: finalAdmin,
            constructorAdmin,
            minter: minterAddress || null,
            estimatedDeployGas: estimate.toString(),
            estimatedRoleSetupGas: rolesExtraGas.toString(),
            gasPriceWei: gasPrice.toString(),
            estimatedCostEth: ethers.utils.formatEther(cost),
            estimatedTotalCostEth: ethers.utils.formatEther(totalCost),
            balanceEth: ethers.utils.formatEther(balance),
            sufficientBalance: balance.gte(totalCost),
        }, null, 2));
        return;
    }

    const gasPrice = await resolveDeployGasPrice(provider);
    console.log(`⛽ Gas price legacy: ${gasPrice.toString()} wei`);
    const contract = await Factory.deploy(factoryAddress, rootTreasury, constructorAdmin, { gasPrice });

    // Support ethers v5 and v6 wait methods
    if (contract.waitForDeployment) {
        await contract.waitForDeployment(); // v6
    } else {
        await contract.deployed(); // v5
    }

    const address = contract.address || await contract.getAddress();

    console.log(`✅ PBOXToken successfully deployed at: ${address}`);

    const DEFAULT_ADMIN_ROLE = ethers.constants.HashZero;
    const ADMIN_ROLE = ethers.utils.id('ADMIN_ROLE');
    const MINTER_ROLE = ethers.utils.id('MINTER_ROLE');
    const safeWait = async (tx: any, label: string) => {
        const receipt = tx.wait ? await tx.wait() : tx;
        console.log(`   tx ${label}: ${receipt?.transactionHash || receipt?.hash || tx.hash || ''}`);
    };

    // 1. Otorgar MINTER_ROLE al worker dedicado (el deployer aún es admin temporal).
    if (minterAddress) {
        if (!ethers.utils.isAddress(minterAddress)) {
            throw new Error(`PBOX_MINTER_ADDRESS inválida: ${minterAddress}`);
        }
        if (!(await contract.hasRole(MINTER_ROLE, minterAddress))) {
            await safeWait(await contract.grantRole(MINTER_ROLE, minterAddress, { gasPrice }), 'grant MINTER_ROLE worker');
            console.log(`✅ MINTER_ROLE otorgado a ${minterAddress}`);
        } else {
            console.log(`ℹ️ ${minterAddress} ya tiene MINTER_ROLE`);
        }
    }

    // 2. Transferir ADMIN_ROLE + DEFAULT_ADMIN_ROLE al admin final (Safe/multisig).
    if (finalAdmin.toLowerCase() !== wallet.address.toLowerCase()) {
        if (!ethers.utils.isAddress(finalAdmin)) {
            throw new Error(`PBOX_ADMIN_ADDRESS inválida: ${finalAdmin}`);
        }
        if (!(await contract.hasRole(DEFAULT_ADMIN_ROLE, finalAdmin))) {
            await safeWait(await contract.grantRole(DEFAULT_ADMIN_ROLE, finalAdmin, { gasPrice }), 'grant DEFAULT_ADMIN_ROLE');
        }
        if (!(await contract.hasRole(ADMIN_ROLE, finalAdmin))) {
            await safeWait(await contract.grantRole(ADMIN_ROLE, finalAdmin, { gasPrice }), 'grant ADMIN_ROLE');
        }
        // 3. Verificar antes de renunciar.
        if (
            !(await contract.hasRole(DEFAULT_ADMIN_ROLE, finalAdmin)) ||
            !(await contract.hasRole(ADMIN_ROLE, finalAdmin))
        ) {
            throw new Error('No se pudo verificar ADMIN_ROLE/DEFAULT_ADMIN_ROLE en el admin final; deployer conserva roles');
        }
        // 4. Revocar MINTER_ROLE del deployer si lo tuviera (factory=deployer) y renunciar a sus roles admin.
        if (await contract.hasRole(MINTER_ROLE, wallet.address)) {
            await safeWait(await contract.revokeRole(MINTER_ROLE, wallet.address, { gasPrice }), 'revoke MINTER_ROLE deployer');
        }
        if (await contract.hasRole(ADMIN_ROLE, wallet.address)) {
            await safeWait(await contract.renounceRole(ADMIN_ROLE, wallet.address, { gasPrice }), 'renounce ADMIN_ROLE deployer');
        }
        if (await contract.hasRole(DEFAULT_ADMIN_ROLE, wallet.address)) {
            await safeWait(await contract.renounceRole(DEFAULT_ADMIN_ROLE, wallet.address, { gasPrice }), 'renounce DEFAULT_ADMIN_ROLE deployer');
        }
        const deployerClean =
            !(await contract.hasRole(DEFAULT_ADMIN_ROLE, wallet.address)) &&
            !(await contract.hasRole(ADMIN_ROLE, wallet.address)) &&
            !(await contract.hasRole(MINTER_ROLE, wallet.address));
        if (!deployerClean) {
            throw new Error('El deployer conserva roles tras la transferencia; revisar manualmente');
        }
        console.log(`✅ Roles admin transferidos a ${finalAdmin}; deployer sin roles`);
    }

    // 5. Verificación final de roles.
    const [finalAdminOk, workerMinter] = await Promise.all([
        contract.hasRole(DEFAULT_ADMIN_ROLE, finalAdmin),
        minterAddress ? contract.hasRole(MINTER_ROLE, minterAddress) : Promise.resolve(true),
    ]);
    if (!finalAdminOk || !workerMinter) {
        throw new Error('Verificación de roles fallida tras el deploy');
    }
    console.log(`✅ Verificado: admin=${finalAdmin}, minter=${minterAddress || '(factory)'}`);

    console.log("\n⚠️ IMPORTANT: Update your .env or Config with this address!");
    console.log(`PBOX_TOKEN_ADDRESS=${address}`);
    console.log(`PBOX_CHAIN_ID=${chainId}`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
