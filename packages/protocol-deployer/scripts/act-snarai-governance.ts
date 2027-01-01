/**
 * Vota o ejecuta una propuesta del W2EGovernor de S'Narai.
 * Uso (desde packages/protocol-deployer):
 *   bun --env-file=../../apps/dashboard/.env.local.bak run scripts/act-snarai-governance.ts vote 1
 *   bun --env-file=../../apps/dashboard/.env.local.bak run scripts/act-snarai-governance.ts execute 1
 * Requiere una llave con poder de voto (artefactos) para vote; execute es público tras endTime.
 */
import * as ethers from 'ethers';

const GOV = process.env.SNARAI_GOVERNOR_ADDRESS || '0x9F753EB3DC20E6cfF0F552658F5b1E3d51C2Db9b';
const RPC = process.env.BASE_RPC_URL || 'https://base.drpc.org';
const action = (process.argv[2] || '').toLowerCase();
const proposalId = Number(process.argv[3] || '1');
const key = process.env.SNARAI_VOTER_PRIVATE_KEY || process.env.SNARAI_HOLDER_PRIVATE_KEY || process.env.PROTOCOL_ADMIN_PRIVATE_KEY || '';

const ABI = [
  'function vote(uint256 proposalId, bool support)',
  'function execute(uint256 proposalId)',
  'function getProposalState(uint256) view returns (uint8)',
  'function canExecute(uint256) view returns (bool)',
  'function votes(uint256,address) view returns (bool,bool,uint256)',
];

async function main() {
  const anyEthers = ethers as any;
  const provider = new anyEthers.providers.StaticJsonRpcProvider(RPC, 8453);
  if (!key) throw new Error('Falta SNARAI_VOTER_PRIVATE_KEY (wallet con artefactos) para vote; para execute no se necesita si se usa otra llave con gas.');
  const wallet = new anyEthers.Wallet(key, provider);
  const gov = new anyEthers.Contract(GOV, ABI, wallet);
  console.log({ action, proposalId, signer: wallet.address, canExecute: await gov.canExecute(proposalId) });
  const block = await provider.getBlock('latest');
  const baseFee = anyEthers.BigNumber.from((block as any)?.baseFeePerGas || 0);
  const gasPrice = baseFee.mul(2).add(anyEthers.utils.parseUnits('0.001', 'gwei'));
  if (action === 'vote') {
    const tx = await gov.vote(proposalId, true, { gasLimit: 250_000, gasPrice });
    console.log('vote tx', tx.hash);
    const r = await tx.wait();
    console.log('confirmed', r.status, 'block', r.blockNumber);
  } else if (action === 'execute') {
    const tx = await gov.execute(proposalId, { gasLimit: 350_000, gasPrice });
    console.log('execute tx', tx.hash);
    const r = await tx.wait();
    console.log('confirmed', r.status, 'block', r.blockNumber);
  } else {
    throw new Error('Acción inválida: usa vote|execute');
  }
}
main().catch((e) => { console.error(e?.message || e); process.exit(1); });
