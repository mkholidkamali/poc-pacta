// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// POC — boleh dibuang.
/// Brankas untuk AI agent: agent (spender) hanya bisa MENGAJUKAN pembayaran,
/// vault yang memutuskan lolos/tidak berdasarkan aturan pemilik (owner).
/// Aturan POC: (1) allowlist penerima, (2) limit per transaksi.
contract PactaVaultPoc {
    using SafeERC20 for IERC20;

    IERC20 public immutable asset;
    address public immutable owner;
    address public spender;
    uint256 public perTxLimit;
    mapping(address => bool) public allowlisted;

    error OnlyOwner();
    error OnlySpender();
    error NotAllowlisted(address to);
    error OverPerTx(uint256 amount, uint256 limit);

    event SpendExecuted(address indexed to, uint256 amount);
    event AllowlistSet(address indexed to, bool ok);
    event PerTxLimitSet(uint256 limit);

    constructor(IERC20 asset_, address spender_, uint256 perTxLimit_) {
        asset = asset_;
        owner = msg.sender;
        spender = spender_;
        perTxLimit = perTxLimit_;
        emit PerTxLimitSet(perTxLimit_);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert OnlyOwner();
        _;
    }

    function setAllowlist(address to, bool ok) external onlyOwner {
        allowlisted[to] = ok;
        emit AllowlistSet(to, ok);
    }

    function setPerTxLimit(uint256 limit) external onlyOwner {
        perTxLimit = limit;
        emit PerTxLimitSet(limit);
    }

    function spend(address to, uint256 amount) external {
        if (msg.sender != spender && msg.sender != owner) revert OnlySpender();
        if (!allowlisted[to]) revert NotAllowlisted(to);
        if (amount > perTxLimit) revert OverPerTx(amount, perTxLimit);

        asset.safeTransfer(to, amount);
        emit SpendExecuted(to, amount);
    }
}
