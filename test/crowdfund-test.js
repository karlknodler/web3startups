const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Crowdfund", function () {
  let crowdfund;
  let owner;
  let donor;

  beforeEach(async function () {
    [owner, donor] = await ethers.getSigners();
    const Crowdfund = await ethers.getContractFactory("Crowdfund");
    crowdfund = await Crowdfund.deploy();
    await crowdfund.deployed();
  });

  it("creates a campaign", async function () {
    await expect(
      crowdfund.createCampaign("Save the park", "Build a community space", ethers.parseEther("2"), 3600)
    )
      .to.emit(crowdfund, "CampaignCreated")
      .withArgs(1, owner.address, ethers.parseEther("2"), await crowdfund.campaigns(1).then((c) => c.deadline));

    const campaign = await crowdfund.campaigns(1);
    expect(campaign.owner).to.equal(owner.address);
    expect(campaign.goal).to.equal(ethers.parseEther("2"));
  });

  it("accepts pledges and allows refund if goal not met", async function () {
    await crowdfund.createCampaign("Project", "Test", ethers.parseEther("5"), 1);
    await crowdfund.connect(donor).pledge(1, { value: ethers.parseEther("1") });

    const pledge = await crowdfund.pledges(1, donor.address);
    expect(pledge).to.equal(ethers.parseEther("1"));

    await ethers.provider.send("evm_increaseTime", [2]);
    await ethers.provider.send("evm_mine");

    await expect(crowdfund.connect(donor).refund(1))
      .to.emit(crowdfund, "Refunded")
      .withArgs(1, donor.address, ethers.parseEther("1"));
  });

  it("lets owner claim when goal reached", async function () {
    await crowdfund.createCampaign("Project", "Test", ethers.parseEther("1"), 1);
    await crowdfund.connect(donor).pledge(1, { value: ethers.parseEther("1") });

    await ethers.provider.send("evm_increaseTime", [2]);
    await ethers.provider.send("evm_mine");

    await expect(crowdfund.claim(1)).to.emit(crowdfund, "Claimed");
  });

  it("prevents frozen accounts from pledging", async function () {
    await crowdfund.createCampaign("Safe", "Compliance test", ethers.parseEther("3"), 1000);

    await expect(crowdfund.connect(donor).freezeAccount(donor.address)).to.be.revertedWith("Not admin");
    await crowdfund.connect(owner).freezeAccount(donor.address);

    await expect(crowdfund.connect(donor).pledge(1, { value: ethers.parseEther("1") })).to.be.revertedWith(
      "Account is frozen"
    );
  });

  it("allows admin to freeze campaigns and reverse pledges", async function () {
    await crowdfund.createCampaign("Regulated", "AUSTRAC test", ethers.parseEther("10"), 1000);
    await crowdfund.connect(donor).pledge(1, { value: ethers.parseEther("2") });

    await crowdfund.connect(owner).freezeCampaign(1);
    await expect(crowdfund.connect(donor).pledge(1, { value: ethers.parseEther("1") })).to.be.revertedWith(
      "Campaign is frozen"
    );

    await crowdfund.connect(owner).reversePledge(1, donor.address);
    const pledged = await crowdfund.pledges(1, donor.address);
    expect(pledged).to.equal(0);
  });

  it("enforces retail annual investment caps", async function () {
    await crowdfund.setRetailAnnualCap(ethers.parseEther("1"));
    await crowdfund.createCampaign("Retail cap", "Annual limit test", ethers.parseEther("10"), 1000);

    await crowdfund.connect(donor).pledge(1, { value: ethers.parseEther("1") });
    await expect(crowdfund.connect(donor).pledge(1, { value: ethers.parseEther("0.1") })).to.be.revertedWith(
      "Retail investor annual cap exceeded"
    );

    await ethers.provider.send("evm_increaseTime", [365 * 24 * 3600]);
    await ethers.provider.send("evm_mine");

    await crowdfund.connect(donor).pledge(1, { value: ethers.parseEther("0.1") });
    const pledge = await crowdfund.pledges(1, donor.address);
    expect(pledge).to.equal(ethers.parseEther("1.1"));
  });

  it("allows sophisticated investors to exceed the retail cap", async function () {
    await crowdfund.setRetailAnnualCap(ethers.parseEther("1"));
    await crowdfund.setInvestorTier(donor.address, true);
    await crowdfund.createCampaign("Sophisticated", "Cap-exempt test", ethers.parseEther("20"), 1000);

    await crowdfund.connect(donor).pledge(1, { value: ethers.parseEther("2") });
    const pledge = await crowdfund.pledges(1, donor.address);
    expect(pledge).to.equal(ethers.parseEther("2"));
  });
});
