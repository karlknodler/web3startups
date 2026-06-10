import { useEffect, useState } from "react";
import { ethers } from "ethers";

const contractAbi = [
  "function campaignCount() view returns (uint256)",
  "function campaigns(uint256) view returns (address owner, string title, string description, uint256 goal, uint256 pledged, uint256 deadline, bool claimed)",
  "function createCampaign(string title, string description, uint256 goal, uint256 duration)",
  "function pledge(uint256 id) payable",
  "function claim(uint256 id)",
  "function refund(uint256 id)"
];

const contractAddress = "REPLACE_WITH_DEPLOYED_ADDRESS";

function App() {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [goal, setGoal] = useState("");
  const [duration, setDuration] = useState("86400");
  const [pledgeValue, setPledgeValue] = useState({});

  useEffect(() => {
    if (window.ethereum) {
      const _provider = new ethers.BrowserProvider(window.ethereum);
      setProvider(_provider);
    }
  }, []);

  useEffect(() => {
    if (!provider) return;
    async function init() {
      const _signer = await provider.getSigner();
      setSigner(_signer);
      const _contract = new ethers.Contract(contractAddress, contractAbi, _signer);
      setContract(_contract);
      await loadCampaigns(_contract);
    }
    init().catch(console.error);
  }, [provider]);

  async function loadCampaigns(contractInstance) {
    const count = await contractInstance.campaignCount();
    const num = count.toNumber();
    const list = [];
    for (let i = 1; i <= num; i++) {
      const c = await contractInstance.campaigns(i);
      list.push({
        id: i,
        owner: c.owner,
        title: c.title,
        description: c.description,
        goal: ethers.formatEther(c.goal),
        pledged: ethers.formatEther(c.pledged),
        deadline: new Date(c.deadline.toNumber() * 1000).toLocaleString(),
        claimed: c.claimed
      });
    }
    setCampaigns(list);
  }

  async function connectWallet() {
    await provider.send("eth_requestAccounts", []);
    const _signer = await provider.getSigner();
    setSigner(_signer);
  }

  async function createCampaign() {
    if (!contract) return;
    const tx = await contract.createCampaign(title, description, ethers.parseEther(goal), Number(duration));
    await tx.wait();
    await loadCampaigns(contract);
  }

  async function pledgeToCampaign(id) {
    const amount = pledgeValue[id] || "0.01";
    const tx = await contract.pledge(id, { value: ethers.parseEther(amount) });
    await tx.wait();
    await loadCampaigns(contract);
  }

  async function claimCampaign(id) {
    const tx = await contract.claim(id);
    await tx.wait();
    await loadCampaigns(contract);
  }

  async function refundCampaign(id) {
    const tx = await contract.refund(id);
    await tx.wait();
    await loadCampaigns(contract);
  }

  return (
    <div className="app">
      <header>
        <h1>Crowdfund DApp</h1>
        <button onClick={connectWallet}>Connect Wallet</button>
      </header>

      <section className="form-card">
        <h2>Create Campaign</h2>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" />
        <input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Goal (ETH)" />
        <input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Duration (seconds)" />
        <button onClick={createCampaign}>Create Campaign</button>
      </section>

      <section className="campaigns">
        <h2>Campaigns</h2>
        {campaigns.length === 0 ? (
          <p>No campaigns yet.</p>
        ) : (
          campaigns.map((campaign) => (
            <div key={campaign.id} className="campaign-card">
              <h3>{campaign.title}</h3>
              <p>{campaign.description}</p>
              <p>Owner: {campaign.owner}</p>
              <p>Goal: {campaign.goal} ETH</p>
              <p>Pledged: {campaign.pledged} ETH</p>
              <p>Deadline: {campaign.deadline}</p>
              <div className="actions">
                <input
                  value={pledgeValue[campaign.id] || "0.01"}
                  onChange={(e) => setPledgeValue({ ...pledgeValue, [campaign.id]: e.target.value })}
                  placeholder="Amount"
                />
                <button onClick={() => pledgeToCampaign(campaign.id)}>Pledge</button>
                <button onClick={() => claimCampaign(campaign.id)}>Claim</button>
                <button onClick={() => refundCampaign(campaign.id)}>Refund</button>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

export default App;
