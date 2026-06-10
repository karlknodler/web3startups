// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract Crowdfund {
    struct Campaign {
        address owner;
        string title;
        string description;
        uint256 goal;
        uint256 pledged;
        uint256 deadline;
        bool claimed;
    }

    address public admin;
    uint256 public campaignCount;
    uint256 public retailAnnualCap = 10000 ether;

    struct InvestorProfile {
        bool sophisticated;
        uint256 investedThisYear;
        uint256 lastInvestmentYear;
    }

    mapping(uint256 => Campaign) public campaigns;
    mapping(uint256 => mapping(address => uint256)) public pledges;
    mapping(address => InvestorProfile) public investorProfiles;
    mapping(address => bool) public frozenAccount;
    mapping(uint256 => bool) public frozenCampaign;
    bool private locked;

    event CampaignCreated(uint256 indexed id, address indexed owner, uint256 goal, uint256 deadline);
    event InvestorTierUpdated(address indexed investor, bool sophisticated);
    event RetailAnnualCapUpdated(uint256 cap);
    event Pledged(uint256 indexed id, address indexed sender, uint256 amount);
    event Refunded(uint256 indexed id, address indexed sender, uint256 amount);
    event Claimed(uint256 indexed id, uint256 amount);
    event AccountFrozen(address indexed account);
    event AccountUnfrozen(address indexed account);
    event CampaignFrozen(uint256 indexed id);
    event CampaignUnfrozen(uint256 indexed id);
    event PledgeReversed(uint256 indexed id, address indexed sender, uint256 amount);
    event AdminChanged(address indexed previousAdmin, address indexed newAdmin);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Not admin");
        _;
    }

    modifier nonReentrant() {
        require(!locked, "Reentrant call");
        locked = true;
        _;
        locked = false;
    }

    modifier notFrozenAccount(address account) {
        require(!frozenAccount[account], "Account is frozen");
        _;
    }

    modifier notFrozenCampaign(uint256 id) {
        require(!frozenCampaign[id], "Campaign is frozen");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    function setAdmin(address newAdmin) external onlyAdmin {
        require(newAdmin != address(0), "New admin cannot be zero");
        emit AdminChanged(admin, newAdmin);
        admin = newAdmin;
    }

    function setInvestorTier(address investor, bool sophisticated) external onlyAdmin {
        investorProfiles[investor].sophisticated = sophisticated;
        emit InvestorTierUpdated(investor, sophisticated);
    }

    function setRetailAnnualCap(uint256 cap) external onlyAdmin {
        retailAnnualCap = cap;
        emit RetailAnnualCapUpdated(cap);
    }

    function freezeAccount(address account) external onlyAdmin {
        frozenAccount[account] = true;
        emit AccountFrozen(account);
    }

    function unfreezeAccount(address account) external onlyAdmin {
        frozenAccount[account] = false;
        emit AccountUnfrozen(account);
    }

    function freezeCampaign(uint256 id) external onlyAdmin {
        require(campaigns[id].owner != address(0), "Campaign does not exist");
        frozenCampaign[id] = true;
        emit CampaignFrozen(id);
    }

    function unfreezeCampaign(uint256 id) external onlyAdmin {
        frozenCampaign[id] = false;
        emit CampaignUnfrozen(id);
    }

    function createCampaign(
        string calldata title,
        string calldata description,
        uint256 goal,
        uint256 duration
    ) external notFrozenAccount(msg.sender) {
        require(goal > 0, "Goal must be positive");
        require(duration > 0, "Duration must be positive");

        campaignCount += 1;
        uint256 deadline = block.timestamp + duration;

        campaigns[campaignCount] = Campaign({
            owner: msg.sender,
            title: title,
            description: description,
            goal: goal,
            pledged: 0,
            deadline: deadline,
            claimed: false
        });

        emit CampaignCreated(campaignCount, msg.sender, goal, deadline);
    }

    function pledge(uint256 id) external payable notFrozenAccount(msg.sender) notFrozenCampaign(id) {
        Campaign storage campaign = campaigns[id];
        require(campaign.owner != address(0), "Campaign does not exist");
        require(block.timestamp <= campaign.deadline, "Campaign ended");
        require(msg.value > 0, "Pledge must be positive");

        InvestorProfile storage profile = investorProfiles[msg.sender];
        uint256 currentYear = block.timestamp / 365 days;
        if (profile.lastInvestmentYear < currentYear) {
            profile.investedThisYear = 0;
            profile.lastInvestmentYear = currentYear;
        }

        if (!profile.sophisticated) {
            require(
                profile.investedThisYear + msg.value <= retailAnnualCap,
                "Retail investor annual cap exceeded"
            );
        }

        profile.investedThisYear += msg.value;
        campaign.pledged += msg.value;
        pledges[id][msg.sender] += msg.value;

        emit Pledged(id, msg.sender, msg.value);
    }

    function claim(uint256 id) external notFrozenAccount(msg.sender) notFrozenCampaign(id) {
        Campaign storage campaign = campaigns[id];
        require(campaign.owner == msg.sender, "Only owner can claim");
        require(block.timestamp > campaign.deadline, "Campaign still active");
        require(campaign.pledged >= campaign.goal, "Goal not reached");
        require(!campaign.claimed, "Already claimed");

        campaign.claimed = true;
        uint256 amount = campaign.pledged;
        (bool success, ) = campaign.owner.call{value: amount}("");
        require(success, "Claim transfer failed");

        emit Claimed(id, amount);
    }

    function refund(uint256 id) external nonReentrant notFrozenCampaign(id) {
        Campaign storage campaign = campaigns[id];
        require(campaign.owner != address(0), "Campaign does not exist");
        require(block.timestamp > campaign.deadline, "Campaign still active");
        require(campaign.pledged < campaign.goal, "Campaign succeeded");

        uint256 amount = pledges[id][msg.sender];
        require(amount > 0, "No pledge to refund");

        pledges[id][msg.sender] = 0;
        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "Refund transfer failed");

        emit Refunded(id, msg.sender, amount);
    }

    function reversePledge(uint256 id, address sender) external onlyAdmin nonReentrant {
        Campaign storage campaign = campaigns[id];
        require(campaign.owner != address(0), "Campaign does not exist");
        require(!campaign.claimed, "Campaign already claimed");

        uint256 amount = pledges[id][sender];
        require(amount > 0, "No pledge to reverse");

        pledges[id][sender] = 0;
        campaign.pledged -= amount;

        (bool success, ) = sender.call{value: amount}("");
        require(success, "Reverse transfer failed");

        emit PledgeReversed(id, sender, amount);
    }
}
