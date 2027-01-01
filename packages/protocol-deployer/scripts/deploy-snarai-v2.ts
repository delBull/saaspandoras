/**
 * Despliegue controlado de S'Narai v2 — Opción A
 *   - SnaraiAccessCard (ERC-721 soulbound, 1 por wallet)
 *   - SnaraiArtifact  (ERC-20, decimals 0, 1 artefacto = 1 voto)
 *   - configuración de minters, ownership y (opcional) setLicenseToken en W2EGovernor
 *   - (opcional) migración del holder actual: 1 Access Card + 1 artefacto
 *
 * Seguridad:
 *   - Por defecto es PLAN (no envía transacciones). Requiere SNARAI_V2_APPLY=1.
 *   - Nunca imprime la private key.
 *   - Mainnet (base) exige owner y minters explícitos (no usa el deployer como owner final).
 *
 * Uso (desde packages/protocol-deployer):
 *   bun run scripts/deploy-snarai-v2.ts                      # plan
 *   SNARAI_V2_APPLY=1 SNARAI_V2_NETWORK=sepolia ... bun run scripts/deploy-snarai-v2.ts
 *
 * Variables:
 *   PANDORA_ORACLE_PRIVATE_KEY | DEPLOYER_PRIVATE_KEY
 *   SNARAI_V2_NETWORK=base|sepolia
 *   BASE_RPC_URL | SNARAI_V2_RPC_URL | SEPOLIA_RPC_URL
 *   SNARAI_V2_OWNER=0x...            (owner final; Safe/Governor)
 *   SNARAI_V2_ACCESS_MINTER=0x...    (relay/worker que emite Access Cards)
 *   SNARAI_V2_ARTIFACT_MINTER=0x...  (worker/relay que emite artefactos tras pago)
 *   SNARAI_V2_GOVERNOR=0x...         (W2EGovernor; default S'Narai Base si network=base)
 *   SNARAI_V2_SET_GOVERNOR_TOKEN=1   (opcional; sólo si el signer es owner del Governor)
 *   SNARAI_V2_MIGRATE_WALLET=0x...   (opcional; holder a migrar con 1 card + 1 artefacto)
 *   SNARAI_V2_MIGRATE_PHASE_ID=1     (opcional; default 1)
 */
import fs from 'node:fs';
import path from 'node:path';
import * as ethers from 'ethers';

const ROOT = path.resolve(__dirname, '..');
const ACCESS_ARTIFACT = path.join(ROOT, 'src/artifacts/SnaraiAccessCard.json');
const ARTIFACT_ARTIFACT = path.join(ROOT, 'src/artifacts/SnaraiArtifact.json');

const NETWORK = (process.env.SNARAI_V2_NETWORK || 'sepolia').toLowerCase();
const IS_MAINNET = NETWORK === 'base';
const CHAIN_ID = IS_MAINNET ? 8453 : 11155111;
const RPC_URL =
  process.env.SNARAI_V2_RPC_URL ||
  process.env.BASE_RPC_URL ||
  (IS_MAINNET ? 'https://base-rpc.publicnode.com' : process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com');
const DEFAULT_GOVERNOR = IS_MAINNET ? '0x9F753EB3DC20E6cfF0F552658F5b1E3d51C2Db9b' : '';
const GOVERNOR = process.env.SNARAI_V2_GOVERNOR || DEFAULT_GOVERNOR;
const FINAL_OWNER = process.env.SNARAI_V2_OWNER || '';
const ACCESS_MINTERS = (process.env.SNARAI_V2_ACCESS_MINTER || '').split(',').map(x => x.trim()).filter(Boolean);
const ARTIFACT_MINTERS = (process.env.SNARAI_V2_ARTIFACT_MINTER || '').split(',').map(x => x.trim()).filter(Boolean);
const ACCESS_MINTER = ACCESS_MINTERS[0] || '';
const ARTIFACT_MINTER = ARTIFACT_MINTERS[0] || '';
const MIGRATE_WALLET = process.env.SNARAI_V2_MIGRATE_WALLET || '';
const MIGRATE_PHASE_ID = Number(process.env.SNARAI_V2_MIGRATE_PHASE_ID || '1');
const EXISTING_ACCESS = process.env.SNARAI_V2_ACCESS_CARD_ADDRESS || '';
const EXISTING_ARTIFACT = process.env.SNARAI_V2_ARTIFACT_ADDRESS || '';
const APPLY = process.env.SNARAI_V2_APPLY === '1';
const SET_GOVERNOR_TOKEN = process.env.SNARAI_V2_SET_GOVERNOR_TOKEN === '1';
const PRIVATE_KEY = process.env.PANDORA_ORACLE_PRIVATE_KEY || process.env.DEPLOYER_PRIVATE_KEY || '';
const GOVERNOR_OWNER_PRIVATE_KEY = process.env.SNARAI_V2_GOVERNOR_OWNER_PRIVATE_KEY || process.env.PROTOCOL_ADMIN_PRIVATE_KEY || '';

function isAddress(value: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(value);
}
function loadArtifact(file: string, label: string) {
  if (!fs.existsSync(file)) throw new Error(`Artifact ${label} no encontrado: ${file}`);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!json.abi || !json.bytecode || json.bytecode === '0x') throw new Error(`Artifact ${label} sin abi/bytecode`);
  return json as { abi: any[]; bytecode: string };
}

async function main() {
  const accessArtifact = loadArtifact(ACCESS_ARTIFACT, 'SnaraiAccessCard');
  const artifactArtifact = loadArtifact(ARTIFACT_ARTIFACT, 'SnaraiArtifact');
  const ethersAny = ethers as any;

  console.log('S\'Narai v2 — plan de despliegue');
  console.log({ network: NETWORK, chainId: CHAIN_ID, rpcHost: (() => { try { return new URL(RPC_URL).host; } catch { return 'invalid'; } })(), apply: APPLY });
  console.log({ accessArtifactBytes: (accessArtifact.bytecode.length - 2) / 2, artifactArtifactBytes: (artifactArtifact.bytecode.length - 2) / 2 });

  if (IS_MAINNET) {
    const missing = [
      !FINAL_OWNER && 'SNARAI_V2_OWNER',
      !isAddress(FINAL_OWNER) && FINAL_OWNER && 'SNARAI_V2_OWNER (invalid)',
      !ACCESS_MINTER && 'SNARAI_V2_ACCESS_MINTER',
      !isAddress(ACCESS_MINTER) && ACCESS_MINTER && 'SNARAI_V2_ACCESS_MINTER (invalid)',
      !ARTIFACT_MINTER && 'SNARAI_V2_ARTIFACT_MINTER',
      !isAddress(ARTIFACT_MINTER) && ARTIFACT_MINTER && 'SNARAI_V2_ARTIFACT_MINTER (invalid)',
    ].filter(Boolean);
    if (missing.length > 0) {
      console.error('Mainnet requiere configuración explícita. Falta:', missing.join(', '));
      console.error('No se envía ninguna transacción.');
      if (APPLY) process.exit(1);
      return;
    }
  }

  if (!APPLY) {
    console.log('Modo PLAN (sin transacciones). Para ejecutar: SNARAI_V2_APPLY=1 + private key del deployer.');
    console.log('Pasos que ejecutará:');
    console.log(' 1) deploy SnaraiAccessCard(initialOwner=deployer)');
    console.log(' 2) deploy SnaraiArtifact(initialOwner=deployer)');
    console.log(' 3) setMinter(AccessCard, ACCESS_MINTER) + setMinter(Artifact, ARTIFACT_MINTER)');
    if (MIGRATE_WALLET) console.log(` 4) migrar holder ${MIGRATE_WALLET}: adminMint(AccessCard) + mintArtifact(phaseId=${MIGRATE_PHASE_ID}, amount=1)`);
    if (FINAL_OWNER) console.log(` 5) transferOwnership(AccessCard, Artifact) → ${FINAL_OWNER}`);
    if (SET_GOVERNOR_TOKEN) console.log(` 6) W2EGovernor(${GOVERNOR}).setLicenseToken(SnaraiArtifact) si el signer es owner`);
    return;
  }

  if (!PRIVATE_KEY) throw new Error('Falta PANDORA_ORACLE_PRIVATE_KEY o DEPLOYER_PRIVATE_KEY');
  if (!FINAL_OWNER) throw new Error('Falta SNARAI_V2_OWNER');
  if (!ACCESS_MINTER || !ARTIFACT_MINTER) throw new Error('Falta SNARAI_V2_ACCESS_MINTER o SNARAI_V2_ARTIFACT_MINTER');

  const provider = new ethersAny.providers.StaticJsonRpcProvider(RPC_URL, CHAIN_ID);
  const wallet = new ethersAny.Wallet(PRIVATE_KEY, provider);
  const balance = await provider.getBalance(wallet.address);
  console.log('Deployer:', wallet.address, 'balanceEth:', ethersAny.utils.formatEther(balance));
  if (balance.isZero()) throw new Error('Deployer sin ETH para gas');

  const block = await provider.getBlock('latest').catch(() => null);
  const baseFee = ethersAny.BigNumber.from((block as any)?.baseFeePerGas || 0);
  const minGasPrice = ethersAny.utils.parseUnits('0.001', 'gwei');
  const gasPrice = baseFee.mul(2).add(ethersAny.utils.parseUnits('0.001', 'gwei'));
  const overridesWith = (extra: any) => ({ ...extra, gasPrice: gasPrice.gt(minGasPrice) ? gasPrice : minGasPrice });

  let access: any;
  if (EXISTING_ACCESS) {
    if (!isAddress(EXISTING_ACCESS)) throw new Error('SNARAI_V2_ACCESS_CARD_ADDRESS inválida');
    const code = await provider.getCode(EXISTING_ACCESS);
    if (!code || code === '0x') throw new Error(`No hay código en AccessCard ${EXISTING_ACCESS}`);
    access = new ethersAny.Contract(EXISTING_ACCESS, accessArtifact.abi, wallet);
    console.log('SnaraiAccessCard reutilizado:', access.address);
  } else {
    const AccessFactory = new ethersAny.ContractFactory(accessArtifact.abi, accessArtifact.bytecode, wallet);
    access = await AccessFactory.deploy(wallet.address, overridesWith({ gasLimit: 2_500_000 }));
    await access.deployed();
    console.log('SnaraiAccessCard deployed:', access.address, 'tx:', access.deployTransaction.hash);
  }

  let artifact: any;
  if (EXISTING_ARTIFACT) {
    if (!isAddress(EXISTING_ARTIFACT)) throw new Error('SNARAI_V2_ARTIFACT_ADDRESS inválida');
    const code = await provider.getCode(EXISTING_ARTIFACT);
    if (!code || code === '0x') throw new Error(`No hay código en Artifact ${EXISTING_ARTIFACT}`);
    artifact = new ethersAny.Contract(EXISTING_ARTIFACT, artifactArtifact.abi, wallet);
    console.log('SnaraiArtifact reutilizado:', artifact.address);
  } else {
    const ArtifactFactory = new ethersAny.ContractFactory(artifactArtifact.abi, artifactArtifact.bytecode, wallet);
    artifact = await ArtifactFactory.deploy(wallet.address, overridesWith({ gasLimit: 2_500_000 }));
    await artifact.deployed();
    console.log('SnaraiArtifact deployed:', artifact.address, 'tx:', artifact.deployTransaction.hash);
  }

  for (const minter of ACCESS_MINTERS) {
    if (!isAddress(minter)) throw new Error(`Access minter inválido: ${minter}`);
    const tx = await access.setMinter(minter, true, overridesWith({ gasLimit: 120_000 }));
    await tx.wait();
    console.log('AccessCard.setMinter', minter, 'confirmed:', tx.hash);
  }
  for (const minter of ARTIFACT_MINTERS) {
    if (!isAddress(minter)) throw new Error(`Artifact minter inválido: ${minter}`);
    const tx = await artifact.setMinter(minter, true, overridesWith({ gasLimit: 120_000 }));
    await tx.wait();
    console.log('Artifact.setMinter', minter, 'confirmed:', tx.hash);
  }

  if (MIGRATE_WALLET) {
    if (!isAddress(MIGRATE_WALLET)) throw new Error('SNARAI_V2_MIGRATE_WALLET inválida');
    // Mientras el deployer es owner, también es minter.
    const cardTx = await access.adminMint(MIGRATE_WALLET, overridesWith({ gasLimit: 200_000 }));
    await cardTx.wait();
    console.log('AccessCard migrado:', MIGRATE_WALLET, 'tx:', cardTx.hash);
    const artTx = await artifact.mintArtifact(MIGRATE_WALLET, 1, MIGRATE_PHASE_ID, overridesWith({ gasLimit: 200_000 }));
    await artTx.wait();
    console.log('Artifact migrado (1 voto):', MIGRATE_WALLET, 'tx:', artTx.hash);
  }

  if (SET_GOVERNOR_TOKEN && GOVERNOR) {
    try {
      const governor = new ethersAny.Contract(GOVERNOR, [
        'function owner() view returns (address)',
        'function licenseToken() view returns (address)',
        'function setLicenseToken(address)',
      ], provider);
      const govOwner = await governor.owner();
      const currentToken = await governor.licenseToken();
      console.log('Governor owner:', govOwner, 'current licenseToken:', currentToken);
      let signer = wallet;
      if (GOVERNOR_OWNER_PRIVATE_KEY) {
        const ownerWallet = new ethersAny.Wallet(GOVERNOR_OWNER_PRIVATE_KEY, provider);
        if (ownerWallet.address.toLowerCase() === String(govOwner).toLowerCase()) signer = ownerWallet;
      }
      if (String(govOwner).toLowerCase() === signer.address.toLowerCase()) {
        const govWithSigner = governor.connect(signer);
        const tx = await govWithSigner.setLicenseToken(artifact.address, overridesWith({ gasLimit: 150_000 }));
        await tx.wait();
        console.log('W2EGovernor.setLicenseToken confirmed:', tx.hash);
      } else {
        console.warn('El signer NO es owner del Governor; ejecuta setLicenseToken desde el owner:', govOwner);
        console.warn(`  target=${GOVERNOR} setLicenseToken(${artifact.address})`);
      }
    } catch (e: any) {
      console.warn('No se pudo verificar/actualizar setLicenseToken:', e?.message || e);
    }
  }

  if (FINAL_OWNER.toLowerCase() !== wallet.address.toLowerCase()) {
    const accOwn = await access.transferOwnership(FINAL_OWNER, overridesWith({ gasLimit: 100_000 }));
    await accOwn.wait();
    const artOwn = await artifact.transferOwnership(FINAL_OWNER, overridesWith({ gasLimit: 100_000 }));
    await artOwn.wait();
    console.log('Ownership transferido a:', FINAL_OWNER);
  }

  console.log('\nRESULTADO (guardar en entorno / config):');
  console.log(`SNARAI_ACCESS_CARD_ADDRESS=${access.address}`);
  console.log(`SNARAI_ARTIFACT_ADDRESS=${artifact.address}`);
}

main().catch((error) => {
  console.error('Deploy S\'Narai v2 falló:', error?.message || error);
  process.exit(1);
});
