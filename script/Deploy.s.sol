// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {PactaVaultPoc} from "../src/PactaVaultPoc.sol";
import {MockUSDC} from "../src/MockUSDC.sol";

/// Deploy MockUSDC + vault, allowlist Kopi Senja, setor 1.000 mUSDC ke vault.
contract Deploy is Script {
    uint256 constant PER_TX_LIMIT = 50e6; // 50 USDC
    uint256 constant INITIAL_DEPOSIT = 1_000e6; // 1.000 USDC

    function run() external {
        address agent = vm.envAddress("AGENT_ADDRESS");
        address kopi = vm.envAddress("KOPI_ADDRESS");

        vm.startBroadcast(vm.envUint("OWNER_PK"));
        MockUSDC usdc = new MockUSDC();
        PactaVaultPoc vault = new PactaVaultPoc(usdc, agent, PER_TX_LIMIT);
        vault.setAllowlist(kopi, true);
        usdc.transfer(address(vault), INITIAL_DEPOSIT);
        vm.stopBroadcast();

        console.log("USDC=%s", address(usdc));
        console.log("VAULT=%s", address(vault));
    }
}
