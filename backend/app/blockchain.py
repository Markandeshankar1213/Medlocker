import os
from web3 import Web3
from dotenv import load_dotenv

load_dotenv()

HARDHAT_RPC = os.getenv("HARDHAT_RPC_URL", "http://127.0.0.1:8545")
CONTRACT_ADDRESS = os.getenv("CONTRACT_ADDRESS")
PRIVATE_KEY = os.getenv("PRIVATE_KEY")

# Minimal ABI – only the function we need
ABI = [
    {
        "inputs": [
            {"internalType": "uint256", "name": "prescriptionId", "type": "uint256"},
            {"internalType": "string", "name": "hash", "type": "string"}
        ],
        "name": "storeHash",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "uint256", "name": "prescriptionId", "type": "uint256"}],
        "name": "getHash",
        "outputs": [{"internalType": "string", "name": "", "type": "string"}],
        "stateMutability": "view",
        "type": "function"
    }
]

def store_prescription_hash_onchain(prescription_id: int, hash_str: str) -> str:
    """Store a prescription hash in the local Hardhat blockchain."""
    w3 = Web3(Web3.HTTPProvider(HARDHAT_RPC))
    account = w3.eth.account.from_key(PRIVATE_KEY)
    contract = w3.eth.contract(address=CONTRACT_ADDRESS, abi=ABI)

    txn = contract.functions.storeHash(prescription_id, hash_str).build_transaction({
        'from': account.address,
        'nonce': w3.eth.get_transaction_count(account.address),
        'gas': 200000,
        'gasPrice': w3.eth.gas_price,
    })
    signed_txn = w3.eth.account.sign_transaction(txn, PRIVATE_KEY)
    tx_hash = w3.eth.send_raw_transaction(signed_txn.rawTransaction)
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash)
    return tx_hash.hex()