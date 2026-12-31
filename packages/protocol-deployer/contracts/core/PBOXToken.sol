// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";

/**
 * @title PBOXToken - Token de Utilidad Interna de Pandora's
 * @notice Token de utilidad/participación para el ecosistema Agora by Pandora's.
 * @dev Unidad de cuenta para recompensas verificadas (EARN) y consumo de
 * beneficios internos. NO es un token de inversión, no promete rendimiento y
 * no tiene redención por dinero fiat ni conversión a liquidez.
 *
 * Superficie mínima deliberada:
 * - mint acotado por MINTER_ROLE (worker dedicado) y MAX_TOTAL_SUPPLY;
 * - burn autorizado para sinks/gestión;
 * - pausa de emergencia y administración por multisig (ADMIN_ROLE /
 *   DEFAULT_ADMIN_ROLE);
 * - sin funciones de conversión a liquidez ni de retiro de activos de respaldo.
 */
contract PBOXToken is ERC20, ERC20Burnable, AccessControl, ReentrancyGuard, Pausable {
    // ========== ROLES DE ACCESO ==========

    /// @notice Rol para acuñar nuevos tokens (worker dedicado)
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

    /// @notice Rol para quemar tokens (sólo contratos autorizados)
    bytes32 public constant BURNER_ROLE = keccak256("BURNER_ROLE");

    /// @notice Rol administrativo (multisig de Pandora's)
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");

    // ========== CONFIGURACIÓN CORE ==========

    /// @notice Dirección de la Fábrica Modular / admin operativo
    address public factory;

    /// @notice Dirección de la Tesorería Root
    address public rootTreasury;

    // ========== CONTROL DE SUMINISTRO ==========

    /// @notice Suministro máximo total (para evitar inflación descontrolada)
    uint256 public constant MAX_TOTAL_SUPPLY = 100_000_000 * 10**18; // 100M PBOX

    // ========== ENUMS ==========

    enum MintReason {
        REWARD,
        GAMIFICATION,
        STAKING,
        MIGRATION,
        VOUCHER_CLAIM,
        OTHER
    }

    // ========== EVENTOS ==========

    event TokensMinted(address indexed to, uint256 amount, MintReason reason);
    event TokensBurned(address indexed from, uint256 amount, string reason);
    event FactoryUpdated(address indexed oldFactory, address indexed newFactory);
    event EmergencyWithdraw(address indexed to, uint256 amount);

    // ========== CONSTRUCTOR ==========

    constructor(
        address _factory,
        address _rootTreasury,
        address admin
    ) ERC20("Pandora's BOX Token", "PBOX") {
        require(_factory != address(0), "PBOX: Invalid factory");
        require(_rootTreasury != address(0), "PBOX: Invalid treasury");
        require(admin != address(0), "PBOX: Invalid admin");

        factory = _factory;
        rootTreasury = _rootTreasury;

        // Setup roles
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ADMIN_ROLE, admin);
        _grantRole(MINTER_ROLE, _factory); // Solo factory puede mint
        _grantRole(BURNER_ROLE, _factory); // Solo factory puede burn inicialmente
    }

    // ========== MODIFICADORES ==========

    modifier onlyFactory() {
        require(msg.sender == factory, "PBOX: Only factory");
        _;
    }

    modifier onlyAdmin() {
        require(hasRole(ADMIN_ROLE, msg.sender), "PBOX: Only admin");
        _;
    }

    // ========== FUNCIONES DE MINT ==========

    /**
     * @notice Acuña tokens para recompensas verificadas (EARN) y participación
     * @param to Dirección del destinatario
     * @param amount Cantidad a acuñar
     * @param reason Razón de la acuñación (para trazabilidad)
     */
    function mint(
        address to,
        uint256 amount,
        MintReason reason
    ) external onlyRole(MINTER_ROLE) nonReentrant whenNotPaused {
        require(to != address(0), "PBOX: Invalid recipient");
        require(amount > 0, "PBOX: Amount must be positive");
        require(totalSupply() + amount <= MAX_TOTAL_SUPPLY, "PBOX: Max supply exceeded");

        _mint(to, amount);
        emit TokensMinted(to, amount, reason);
    }

    // ========== FUNCIONES DE BURN ==========

    /**
     * @notice Burn controlado por contratos autorizados
     * @param from Dirección desde donde quemar
     * @param amount Cantidad a quemar
     * @param reason Razón del burn
     */
    function burnFromAuthorized(
        address from,
        uint256 amount,
        string calldata reason
    ) external onlyRole(BURNER_ROLE) {
        require(from != address(0), "PBOX: Invalid address");
        require(amount > 0, "PBOX: Amount must be positive");
        require(balanceOf(from) >= amount, "PBOX: Insufficient balance");

        _burn(from, amount);
        emit TokensBurned(from, amount, reason);
    }

    // ========== FUNCIONES ADMINISTRATIVAS ==========

    /**
     * @notice Actualiza la dirección de la fábrica
     * @param newFactory Nueva dirección de la fábrica
     */
    function updateFactory(address newFactory) external onlyAdmin {
        require(newFactory != address(0), "PBOX: Invalid factory");
        address oldFactory = factory;
        factory = newFactory;

        // Revocar permisos de la factory anterior
        _revokeRole(MINTER_ROLE, oldFactory);
        _revokeRole(BURNER_ROLE, oldFactory);

        // Otorgar permisos a la nueva factory
        _grantRole(MINTER_ROLE, newFactory);
        _grantRole(BURNER_ROLE, newFactory);

        emit FactoryUpdated(oldFactory, newFactory);
    }

    /**
     * @notice Otorga permisos de burner a contratos específicos
     * @param burner Dirección que puede quemar tokens
     */
    function authorizeBurner(address burner) external onlyAdmin {
        require(burner != address(0), "PBOX: Invalid burner");
        _grantRole(BURNER_ROLE, burner);
    }

    /**
     * @notice Revoca permisos de burner
     * @param burner Dirección a revocar
     */
    function revokeBurner(address burner) external onlyAdmin {
        _revokeRole(BURNER_ROLE, burner);
    }

    /**
     * @notice Pausa emisiones y transferencias de emergencia
     */
    function pause() external onlyAdmin {
        _pause();
    }

    /**
     * @notice Reanuda emisiones y transferencias
     */
    function unpause() external onlyAdmin {
        _unpause();
    }

    /**
     * @notice Permite al admin retirar ETH atascado (caso de emergencia)
     */
    function withdrawETH(address to) external onlyAdmin {
        require(to != address(0), "PBOX: Invalid address");
        uint256 balance = address(this).balance;
        require(balance > 0, "PBOX: No ETH to withdraw");

        (bool success, ) = to.call{value: balance}("");
        require(success, "PBOX: ETH Transfer failed");

        emit EmergencyWithdraw(to, balance);
    }

    // ========== FUNCIONES DE VISTA ==========

    /**
     * @notice Obtiene información completa del token
     */
    function getTokenInfo() external view returns (
        uint256 totalSupply_,
        uint256 maxSupply_
    ) {
        return (
            totalSupply(),
            MAX_TOTAL_SUPPLY
        );
    }

    // ========== OVERRIDE DE ERC20 ==========

    /**
     * @notice Override para prevenir burns directos (solo autorizados)
     */
    function burn(uint256 amount) public override onlyRole(BURNER_ROLE) {
        super.burn(amount);
    }

    /**
     * @notice Override para prevenir burns directos desde otros
     */
    function burnFrom(address account, uint256 amount) public override onlyRole(BURNER_ROLE) {
        super.burnFrom(account, amount);
    }

    // ========== RECEIVE FUNCTION ==========

    /**
     * @notice Acepta ETH remanente; el admin puede recuperarlo con withdrawETH
     */
    receive() external payable {
        // Sin lógica de respaldo ni conversión: sólo recepción accidental/emergencia.
    }
}
