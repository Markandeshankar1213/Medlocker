const { ethers } = require("hardhat");

async function main() {
  const Ledger = await ethers.getContractFactory("PrescriptionLedger");
  const ledger = await Ledger.deploy();
  await ledger.deployed();
  console.log("PrescriptionLedger deployed to:", ledger.address);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });