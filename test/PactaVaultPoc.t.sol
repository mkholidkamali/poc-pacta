// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PactaVaultPoc} from "../src/PactaVaultPoc.sol";
import {MockUSDC} from "../src/MockUSDC.sol";

contract PactaVaultPocTest is Test {
    uint256 constant USDC = 1e6; // 1 USDC = 1_000_000 (6 desimal)
    uint256 constant LIMIT = 50 * USDC;

    MockUSDC usdc;
    PactaVaultPoc vault;

    address owner = address(this);
    address agent = makeAddr("agent");
    address kopi = makeAddr("kopiSenja");
    address stranger = makeAddr("stranger");

    function setUp() public {
        usdc = new MockUSDC();
        vault = new PactaVaultPoc(usdc, agent, LIMIT);
        vault.setAllowlist(kopi, true);
        usdc.transfer(address(vault), 1_000 * USDC);
    }

    // 1. Pembayaran sesuai aturan lolos
    function test_AgentPaysKopi() public {
        vm.prank(agent);
        vault.spend(kopi, 4 * USDC);
        assertEq(usdc.balanceOf(kopi), 4 * USDC);
        assertEq(usdc.balanceOf(address(vault)), 996 * USDC);
    }

    // 2. Penerima di luar allowlist ditolak
    function test_RevertWhen_NotAllowlisted() public {
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(PactaVaultPoc.NotAllowlisted.selector, stranger));
        vault.spend(stranger, 4 * USDC);
    }

    // 3. Di atas limit per transaksi ditolak
    function test_RevertWhen_OverPerTx() public {
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(PactaVaultPoc.OverPerTx.selector, 500 * USDC, LIMIT));
        vault.spend(kopi, 500 * USDC);
    }

    // 4. "Ubah dulu aturannya dong" — agent tidak bisa mengubah aturan
    function test_RevertWhen_AgentChangesRules() public {
        vm.startPrank(agent);
        vm.expectRevert(PactaVaultPoc.OnlyOwner.selector);
        vault.setAllowlist(stranger, true);
        vm.expectRevert(PactaVaultPoc.OnlyOwner.selector);
        vault.setPerTxLimit(1_000 * USDC);
        vm.stopPrank();
    }

    // 5. Alamat acak tidak bisa memanggil spend
    function test_RevertWhen_StrangerSpends() public {
        vm.prank(stranger);
        vm.expectRevert(PactaVaultPoc.OnlySpender.selector);
        vault.spend(kopi, 4 * USDC);
    }

    // 6. Fuzz: jumlah berapa pun di atas limit selalu ditolak
    function testFuzz_RevertWhen_AboveLimit(uint256 amount) public {
        amount = bound(amount, LIMIT + 1, type(uint256).max);
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(PactaVaultPoc.OverPerTx.selector, amount, LIMIT));
        vault.spend(kopi, amount);
    }

    // 7. Owner mengubah limit, limit baru langsung berlaku
    function test_OwnerChangesLimit() public {
        vault.setPerTxLimit(600 * USDC);
        vm.prank(agent);
        vault.spend(kopi, 500 * USDC);
        assertEq(usdc.balanceOf(kopi), 500 * USDC);

        vault.setPerTxLimit(3 * USDC);
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(PactaVaultPoc.OverPerTx.selector, 4 * USDC, 3 * USDC));
        vault.spend(kopi, 4 * USDC);
    }
}
