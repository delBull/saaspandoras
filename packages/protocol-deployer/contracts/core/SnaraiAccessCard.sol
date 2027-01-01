// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title SnaraiAccessCard
 * @notice Access Card no transferible (SBT) para S'Narai. Máximo 1 por wallet.
 * @dev La emisión se controla con minters autorizados (relay/worker de Pandora's)
 * o claim público cuando el owner lo habilita. No otorga poder de voto por sí sola:
 * el poder de voto vive en SnaraiArtifact (1 artefacto = 1 voto).
 */
contract SnaraiAccessCard is ERC721, Ownable {
    uint256 private _nextTokenId = 1;
    string private _baseTokenURI;

    bool public publicClaimOpen;
    mapping(address => bool) public minters;
    mapping(address => bool) private _hasClaimed;

    event AccessCardMinted(address indexed to, uint256 indexed tokenId, bool viaClaim);
    event MinterUpdated(address indexed minter, bool allowed);
    event PublicClaimUpdated(bool open);
    event BaseURIUpdated(string baseURI);

    modifier onlyMinter() {
        require(minters[msg.sender] || msg.sender == owner(), "AccessCard: not minter");
        _;
    }

    constructor(address initialOwner) ERC721("S'Narai Access Card", "SNARAI-AC") Ownable() {
        if (initialOwner != address(0) && initialOwner != msg.sender) transferOwnership(initialOwner);
    }

    function hasCard(address account) public view returns (bool) {
        return balanceOf(account) > 0;
    }

    function setMinter(address minter, bool allowed) external onlyOwner {
        require(minter != address(0), "AccessCard: invalid minter");
        minters[minter] = allowed;
        emit MinterUpdated(minter, allowed);
    }

    function setPublicClaimOpen(bool open) external onlyOwner {
        publicClaimOpen = open;
        emit PublicClaimUpdated(open);
    }

    function setBaseURI(string calldata baseURI) external onlyOwner {
        _baseTokenURI = baseURI;
        emit BaseURIUpdated(baseURI);
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    /// @notice Claim gratuito/controlado: una sola Access Card por wallet.
    function claim() external {
        require(publicClaimOpen, "AccessCard: claim closed");
        require(!_hasClaimed[msg.sender], "AccessCard: already claimed");
        _mintCard(msg.sender, true);
    }

    /// @notice Emisión controlada por relay/worker (p. ej. tras verificación/pago de Pandora's).
    function adminMint(address to) external onlyMinter {
        _mintCard(to, false);
    }

    /// @notice Alias compatible con el handshake legacy ensure-pandora-key.
    function mint(address to) external onlyMinter {
        _mintCard(to, false);
    }

    function _mintCard(address to, bool viaClaim) private {
        require(to != address(0), "AccessCard: invalid recipient");
        require(!_hasClaimed[to] && balanceOf(to) == 0, "AccessCard: max 1 per wallet");
        _hasClaimed[to] = true;
        uint256 tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        emit AccessCardMinted(to, tokenId, viaClaim);
    }

    /// @dev Soulbound: no transferencias entre wallets; sólo mint/burn.
    function _beforeTokenTransfer(
        address from,
        address to,
        uint256 firstTokenId,
        uint256 batchSize
    ) internal override {
        require(from == address(0) || to == address(0), "AccessCard: soulbound");
        super._beforeTokenTransfer(from, to, firstTokenId, batchSize);
    }
}
