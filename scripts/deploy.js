const hre = require("hardhat");

async function main() {
  const Crowdfund = await hre.ethers.getContractFactory("Crowdfund");
  const crowdfund = await Crowdfund.deploy();
  await crowdfund.deployed();

  console.log("Crowdfund deployed to:", crowdfund.address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
