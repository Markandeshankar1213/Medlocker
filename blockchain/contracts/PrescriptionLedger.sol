// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract PrescriptionLedger {
    mapping(uint => string) private hashes;

    event HashStored(uint indexed prescriptionId, string hash, address indexed by);

    function storeHash(uint prescriptionId, string calldata hash) external {
        require(bytes(hashes[prescriptionId]).length == 0, "Already stored");
        hashes[prescriptionId] = hash;
        emit HashStored(prescriptionId, hash, msg.sender);
    }

    function getHash(uint prescriptionId) external view returns (string memory) {
        return hashes[prescriptionId];
    }
}