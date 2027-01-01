// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title SnaraiArtifact
 * @notice Artefactos S'Narai: 1 artefacto = 1 voto. La compra se cobra en el
 * checkout/orden de Pandora's (fases y precios en Payment Core) y la emisión
 * on-chain la ejecuta un minter autorizado (relay/worker) tras confirmación.
 * Compatible con W2EGovernor: expone getVotes(address) y totalMinted().
 */
contract SnaraiArtifact is ERC20, Ownable {
    uint256 public constant MAX_SUPPLY = 1_000_000;
    mapping(address => bool) public minters;
    mapping(uint8 => uint256) public phaseMinted;

    event ArtifactMinted(address indexed to, uint256 amount, uint8 phaseId, uint256 totalMinted);
    event MinterUpdated(address indexed minter, bool allowed);

    modifier onlyMinter() {
        require(minters[msg.sender] || msg.sender == owner(), "Artifact: not minter");
        _;
    }

    constructor(address initialOwner) ERC20("S'Narai Artifact", "SNARAI-ART") Ownable() {
        if (initialOwner != address(0) && initialOwner != msg.sender) transferOwnership(initialOwner);
    }

    function decimals() public pure override returns (uint8) {
        return 0; // 1 unidad entera = 1 voto
    }

    function setMinter(address minter, bool allowed) external onlyOwner {
        require(minter != address(0), "Artifact: invalid minter");
        minters[minter] = allowed;
        emit MinterUpdated(minter, allowed);
    }

    /// @notice Poder de voto = balance de artefactos (1 artefacto = 1 voto).
    function getVotes(address account) external view returns (uint256) {
        return balanceOf(account);
    }

    function totalMinted() external view returns (uint256) {
        return totalSupply();
    }

    /// @notice Emisión tras pago/orden confirmada en Pandora's. phaseId identifica la fase.
    function mintArtifact(address to, uint256 amount, uint8 phaseId) external onlyMinter {
        require(to != address(0), "Artifact: invalid recipient");
        require(amount > 0, "Artifact: amount must be positive");
        require(totalSupply() + amount <= MAX_SUPPLY, "Artifact: max supply");
        phaseMinted[phaseId] += amount;
        _mint(to, amount);
        emit ArtifactMinted(to, amount, phaseId, totalSupply());
    }
}
