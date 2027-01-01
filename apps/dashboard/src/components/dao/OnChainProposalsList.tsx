'use client';

import { useReadContract, useActiveAccount, TransactionButton } from "thirdweb/react";
import { getContract, prepareContractCall } from "thirdweb";
import { chainWithOwnRpc } from "@/lib/web3/rpc-chains";
import { client } from "@saasfly/shared/thirdweb-client";
import { CheckCircleIcon, ClockIcon, PlayCircleIcon, XCircleIcon } from "lucide-react";
import { toast } from "sonner";

const ZERO = "0x0000000000000000000000000000000000000000";

interface OnChainProposalsListProps {
  votingContractAddress: string;
  chainId: number;
  governanceTokenAddress?: string;
}

const PROPOSAL_TYPE_LABEL: Record<number, string> = {
  0: 'General',
  1: 'Funding',
  2: 'Parámetro',
  3: 'Emergencia',
};

function pick(raw: any, index: number, name: string) {
  if (!raw) return undefined;
  if (raw[name] !== undefined) return raw[name];
  return raw[index];
}

function formatTimestamp(seconds: number): string {
  if (!seconds) return '—';
  try {
    return new Date(seconds * 1000).toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

/**
 * Lee las propuestas directamente del W2EGovernor desplegado (no del
 * Governor estándar de OpenZeppelin): proposalCount(), proposals(id),
 * votes(id, voter), canExecute(id), vote(id, support) y execute(id).
 */
export function OnChainProposalsList({ votingContractAddress, chainId }: OnChainProposalsListProps) {
  const chain = chainWithOwnRpc(chainId);
  const contract = votingContractAddress
    ? getContract({ client, chain, address: votingContractAddress })
    : undefined;
  const dummyContract = getContract({ client, chain, address: ZERO });

  const { data: countRaw, isLoading, refetch } = useReadContract({
    contract: contract || dummyContract,
    method: "function proposalCount() view returns (uint256)",
    params: [],
    queryOptions: { enabled: !!contract },
  });

  const total = countRaw ? Number(countRaw) : 0;
  const ids = Array.from({ length: Math.min(total, 50) }, (_, i) => total - i);

  if (!contract) {
    return <div className="text-xs text-zinc-500">Contrato de gobernanza no disponible.</div>;
  }

  if (isLoading) {
    return <div className="text-xs text-zinc-500 animate-pulse">Cargando propuestas on-chain...</div>;
  }

  if (total === 0) {
    return (
      <div className="text-zinc-500 text-center py-10 border border-zinc-800 rounded-xl">
        No hay propuestas on-chain en este DAO.
        <p className="mt-2 text-[10px] text-zinc-600">
          Las propuestas se crean con <span className="font-mono">propose()</span> en el gobernador y aparecerán aquí.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {ids.map((id) => (
        <ProposalCard
          key={id}
          proposalId={id}
          contract={contract}
          chainId={chainId}
          onRefresh={() => void refetch()}
        />
      ))}
      {total > 50 ? (
        <p className="text-center text-[10px] text-zinc-500">Mostrando las 50 propuestas más recientes.</p>
      ) : null}
    </div>
  );
}

function ProposalCard({
  proposalId,
  contract,
  chainId,
  onRefresh,
}: {
  proposalId: number;
  contract: any;
  chainId: number;
  onRefresh: () => void;
}) {
  const account = useActiveAccount();

  const { data: proposalRaw, refetch: refetchProposal } = useReadContract({
    contract,
    method:
      "function proposals(uint256) view returns (uint256 id, address proposer, string description, uint256 startTime, uint256 endTime, uint256 forVotes, uint256 againstVotes, uint8 state, uint8 proposalType, bool executed)",
    params: [BigInt(proposalId)],
    queryOptions: { enabled: !!contract },
  });

  const { data: canExecuteRaw, refetch: refetchCanExecute } = useReadContract({
    contract,
    method: "function canExecute(uint256) view returns (bool)",
    params: [BigInt(proposalId)],
    queryOptions: { enabled: !!contract },
  });

  const { data: voteRaw, refetch: refetchVote } = useReadContract({
    contract,
    method: "function votes(uint256,address) view returns (bool hasVoted, bool support, uint256 weight)",
    params: [BigInt(proposalId), account?.address || ZERO],
    queryOptions: { enabled: !!contract && !!account?.address },
  });

  if (!proposalRaw) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 text-xs text-zinc-500 animate-pulse">
        Cargando propuesta #{proposalId}...
      </div>
    );
  }

  const proposer = String(pick(proposalRaw, 1, 'proposer') || '');
  const description = String(pick(proposalRaw, 2, 'description') || 'Propuesta sin descripción');
  const startTime = Number(pick(proposalRaw, 3, 'startTime') || 0);
  const endTime = Number(pick(proposalRaw, 4, 'endTime') || 0);
  const forVotes = Number(pick(proposalRaw, 5, 'forVotes') || 0);
  const againstVotes = Number(pick(proposalRaw, 6, 'againstVotes') || 0);
  const proposalType = Number(pick(proposalRaw, 8, 'proposalType') || 0);
  const executed = Boolean(pick(proposalRaw, 9, 'executed'));
  const canExecute = Boolean(canExecuteRaw);
  const hasVoted = Boolean(pick(voteRaw, 0, 'hasVoted'));
  const voteSupport = Boolean(pick(voteRaw, 1, 'support'));
  const voteWeight = Number(pick(voteRaw, 2, 'weight') || 0);

  const now = Math.floor(Date.now() / 1000);
  const isPending = !executed && now < startTime;
  const isActive = !executed && now >= startTime && now <= endTime;
  const isExecutable = !executed && canExecute;
  const totalVotes = forVotes + againstVotes;
  const forPct = totalVotes > 0 ? (forVotes / totalVotes) * 100 : 0;

  let stateLabel = 'Finalizada';
  let stateTone = 'bg-zinc-800 text-zinc-400 border-zinc-700';
  if (executed) {
    stateLabel = 'Ejecutada';
    stateTone = 'bg-lime-900/30 text-lime-500 border-lime-500/30';
  } else if (isPending) {
    stateLabel = 'Pendiente';
    stateTone = 'bg-zinc-800 text-zinc-400 border-zinc-700';
  } else if (isActive) {
    stateLabel = 'Activa';
    stateTone = 'bg-blue-900/30 text-blue-400 border-blue-500/30';
  } else if (isExecutable) {
    stateLabel = 'Aprobada · ejecutable';
    stateTone = 'bg-green-900/30 text-green-400 border-green-500/30';
  } else if (now > endTime) {
    stateLabel = 'Finalizada · no aprobada';
    stateTone = 'bg-red-900/20 text-red-400 border-red-500/30';
  }

  const refreshAll = () => {
    void refetchProposal();
    void refetchCanExecute();
    void refetchVote();
    onRefresh();
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 hover:border-zinc-700 transition-colors">
      <div className="flex justify-between items-start gap-4 mb-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-bold text-white mb-2 break-words">{description}</h3>
          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <span className={`px-2 py-0.5 rounded border ${stateTone}`}>{stateLabel}</span>
            <span className="px-2 py-0.5 rounded border border-zinc-800 bg-zinc-950 text-zinc-400">
              {PROPOSAL_TYPE_LABEL[proposalType] || `Tipo ${proposalType}`}
            </span>
            <span className="text-zinc-500">ID #{proposalId}</span>
            {proposer ? (
              <span className="font-mono text-zinc-500">
                {proposer.slice(0, 6)}…{proposer.slice(-4)}
              </span>
            ) : null}
          </div>
        </div>
        {isActive ? (
          <div className="flex items-center gap-1 text-xs text-blue-400 bg-blue-900/10 px-2 py-1 rounded shrink-0">
            <ClockIcon className="w-3 h-3" />
            <span>Votación en curso</span>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 mb-4 text-[10px] text-zinc-500">
        <div>Inicio: {formatTimestamp(startTime)}</div>
        <div>Fin: {formatTimestamp(endTime)}</div>
      </div>

      <div className="mb-4">
        <div className="flex justify-between text-xs text-zinc-400 mb-1">
          <span>A favor: {forVotes.toLocaleString()}</span>
          <span>En contra: {againstVotes.toLocaleString()}</span>
        </div>
        <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden flex">
          <div className="bg-green-500 h-full" style={{ width: `${forPct}%` }} />
          <div className="bg-red-500 h-full" style={{ width: `${totalVotes > 0 ? 100 - forPct : 0}%` }} />
        </div>
        <p className="mt-1 text-[10px] text-zinc-600">1 licencia = 1 voto · quórum {chainId === 8453 ? 'Base' : chainId}</p>
      </div>

      {isActive ? (
        !account?.address ? (
          <p className="text-xs text-zinc-400 border border-zinc-800 rounded-lg p-3">
            Conecta una wallet con licencia (Access Card) para votar.
          </p>
        ) : hasVoted ? (
          <div className="flex items-center gap-2 text-xs text-zinc-300 border border-zinc-800 rounded-lg p-3">
            {voteSupport ? (
              <CheckCircleIcon className="w-4 h-4 text-green-400" />
            ) : (
              <XCircleIcon className="w-4 h-4 text-red-400" />
            )}
            Ya votaste {voteSupport ? 'a favor' : 'en contra'} con peso {voteWeight.toLocaleString()}.
          </div>
        ) : (
          <div className="flex gap-2 mt-4">
            <TransactionButton
              transaction={() =>
                prepareContractCall({
                  contract,
                  method: "function vote(uint256,bool)",
                  params: [BigInt(proposalId), true],
                })
              }
              onTransactionConfirmed={() => {
                toast.success("Voto registrado: a favor");
                refreshAll();
              }}
              onError={(e) => toast.error((e as Error).message)}
              className="flex-1 !bg-green-600 hover:!bg-green-500 !text-white !py-2 !rounded-lg !text-sm !font-medium"
            >
              Votar a favor
            </TransactionButton>
            <TransactionButton
              transaction={() =>
                prepareContractCall({
                  contract,
                  method: "function vote(uint256,bool)",
                  params: [BigInt(proposalId), false],
                })
              }
              onTransactionConfirmed={() => {
                toast.success("Voto registrado: en contra");
                refreshAll();
              }}
              onError={(e) => toast.error((e as Error).message)}
              className="flex-1 !bg-red-600 hover:!bg-red-500 !text-white !py-2 !rounded-lg !text-sm !font-medium"
            >
              Votar en contra
            </TransactionButton>
          </div>
        )
      ) : null}

      {isExecutable ? (
        <TransactionButton
          transaction={() =>
            prepareContractCall({
              contract,
              method: "function execute(uint256)",
              params: [BigInt(proposalId)],
            })
          }
          onTransactionConfirmed={() => {
            toast.success("Propuesta ejecutada");
            refreshAll();
          }}
          onError={(e) => toast.error("Error ejecutando: " + (e as Error).message)}
          className="w-full mt-4 !bg-lime-600 hover:!bg-lime-500 !text-white !py-2 !rounded-lg !text-sm !font-medium flex items-center justify-center gap-2"
        >
          <PlayCircleIcon className="w-4 h-4" /> Ejecutar propuesta
        </TransactionButton>
      ) : null}
    </div>
  );
}
