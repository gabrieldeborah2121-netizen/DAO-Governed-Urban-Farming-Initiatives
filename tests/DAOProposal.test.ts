import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_ALREADY_EXISTS = 101;
const ERR_INVALID_PROPOSAL = 102;
const ERR_PROPOSAL_EXPIRED = 103;
const ERR_INVALID_STAKE = 104;
const ERR_INVALID_TITLE = 105;
const ERR_INVALID_DESCRIPTION = 106;
const ERR_INVALID_END_BLOCK = 107;
const ERR_INVALID_STATUS = 108;
const ERR_MAX_PROPOSALS_EXCEEDED = 109;
const ERR_INVALID_BUDGET = 110;
const ERR_INVALID_LOCATION = 111;
const ERR_INVALID_CROP_TYPE = 112;
const ERR_INVALID_VOTING_THRESHOLD = 113;
const ERR_PROPOSAL_NOT_FOUND = 114;
const ERR_UPDATE_NOT_ALLOWED = 115;
const ERR_INVALID_UPDATE_PARAM = 116;
const ERR_AUTHORITY_NOT_SET = 117;
const ERR_INVALID_TIMESTAMP = 118;
const ERR_INVALID_DURATION = 119;
const ERR_INVALID_CATEGORY = 120;

interface Proposal {
  creator: string;
  title: string;
  description: string;
  stakeAmount: number;
  createdAt: number;
  endBlock: number;
  status: string;
  budgetRequested: number;
  location: string;
  cropType: string;
  votingThreshold: number;
  category: string;
}

interface ProposalUpdate {
  updateTitle: string;
  updateDescription: string;
  updateBudget: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class DAOProposalMock {
  state: {
    nextProposalId: number;
    maxProposals: number;
    proposalFee: number;
    authorityContract: string | null;
    proposals: Map<number, Proposal>;
    proposalUpdates: Map<number, ProposalUpdate>;
    proposalsByTitle: Map<string, number>;
  } = {
    nextProposalId: 1,
    maxProposals: 500,
    proposalFee: 500,
    authorityContract: null,
    proposals: new Map(),
    proposalUpdates: new Map(),
    proposalsByTitle: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextProposalId: 1,
      maxProposals: 500,
      proposalFee: 500,
      authorityContract: null,
      proposals: new Map(),
      proposalUpdates: new Map(),
      proposalsByTitle: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setProposalFee(newFee: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.proposalFee = newFee;
    return { ok: true, value: true };
  }

  createProposal(
    title: string,
    description: string,
    stakeAmount: number,
    duration: number,
    budgetRequested: number,
    location: string,
    cropType: string,
    votingThreshold: number,
    category: string
  ): Result<number> {
    if (this.state.nextProposalId >= this.state.maxProposals) return { ok: false, value: ERR_MAX_PROPOSALS_EXCEEDED };
    if (title.length < 5 || title.length > 100) return { ok: false, value: ERR_INVALID_TITLE };
    if (description.length < 20 || description.length > 500) return { ok: false, value: ERR_INVALID_DESCRIPTION };
    if (stakeAmount < 1000) return { ok: false, value: ERR_INVALID_STAKE };
    if (duration < 720 || duration > 10080) return { ok: false, value: ERR_INVALID_DURATION };
    if (budgetRequested < 500 || budgetRequested > 1000000) return { ok: false, value: ERR_INVALID_BUDGET };
    if (location.length === 0) return { ok: false, value: ERR_INVALID_LOCATION };
    if (!["vegetables", "fruits", "grains"].includes(cropType)) return { ok: false, value: ERR_INVALID_CROP_TYPE };
    if (votingThreshold <= 0 || votingThreshold > 100) return { ok: false, value: ERR_INVALID_VOTING_THRESHOLD };
    if (!["expansion", "maintenance", "new-plot"].includes(category)) return { ok: false, value: ERR_INVALID_CATEGORY };
    if (this.state.proposalsByTitle.has(title)) return { ok: false, value: ERR_ALREADY_EXISTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_SET };
    this.stxTransfers.push({ amount: this.state.proposalFee, from: this.caller, to: this.state.authorityContract });
    const id = this.state.nextProposalId;
    const endBlock = this.blockHeight + duration;
    const proposal: Proposal = {
      creator: this.caller,
      title,
      description,
      stakeAmount,
      createdAt: this.blockHeight,
      endBlock,
      status: "active",
      budgetRequested,
      location,
      cropType,
      votingThreshold,
      category,
    };
    this.state.proposals.set(id, proposal);
    this.state.proposalsByTitle.set(title, id);
    this.state.nextProposalId++;
    return { ok: true, value: id };
  }

  getProposal(id: number): Proposal | null {
    return this.state.proposals.get(id) || null;
  }

  updateProposal(id: number, updateTitle: string, updateDescription: string, updateBudget: number): Result<boolean> {
    const proposal = this.state.proposals.get(id);
    if (!proposal) return { ok: false, value: false };
    if (proposal.creator !== this.caller) return { ok: false, value: false };
    if (this.blockHeight >= proposal.endBlock) return { ok: false, value: ERR_PROPOSAL_EXPIRED };
    if (updateTitle.length < 5 || updateTitle.length > 100) return { ok: false, value: false };
    if (updateDescription.length < 20 || updateDescription.length > 500) return { ok: false, value: false };
    if (updateBudget < 500 || updateBudget > 1000000) return { ok: false, value: false };
    if (this.state.proposalsByTitle.has(updateTitle) && this.state.proposalsByTitle.get(updateTitle) !== id) {
      return { ok: false, value: false };
    }
    const updated: Proposal = {
      ...proposal,
      title: updateTitle,
      description: updateDescription,
      budgetRequested: updateBudget,
    };
    this.state.proposals.set(id, updated);
    this.state.proposalsByTitle.delete(proposal.title);
    this.state.proposalsByTitle.set(updateTitle, id);
    this.state.proposalUpdates.set(id, {
      updateTitle,
      updateDescription,
      updateBudget,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  getProposalCount(): Result<number> {
    return { ok: true, value: this.state.nextProposalId };
  }

  checkProposalExistence(title: string): Result<boolean> {
    return { ok: true, value: this.state.proposalsByTitle.has(title) };
  }
}

describe("DAOProposal", () => {
  let contract: DAOProposalMock;

  beforeEach(() => {
    contract = new DAOProposalMock();
    contract.reset();
  });

  it("creates a proposal successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createProposal(
      "New Farm Plot",
      "Proposal to add a new urban farm plot in downtown",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(1);
    const proposal = contract.getProposal(1);
    expect(proposal?.title).toBe("New Farm Plot");
    expect(proposal?.description).toBe("Proposal to add a new urban farm plot in downtown");
    expect(proposal?.stakeAmount).toBe(1000);
    expect(proposal?.budgetRequested).toBe(5000);
    expect(proposal?.location).toBe("Downtown Area");
    expect(proposal?.cropType).toBe("vegetables");
    expect(proposal?.votingThreshold).toBe(50);
    expect(proposal?.category).toBe("new-plot");
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate proposal titles", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createProposal(
      "New Farm Plot",
      "Proposal to add a new urban farm plot in downtown",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    const result = contract.createProposal(
      "New Farm Plot",
      "Another proposal with same title",
      2000,
      2880,
      10000,
      "Uptown Area",
      "fruits",
      60,
      "expansion"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_EXISTS);
  });

  it("rejects proposal creation without authority contract", () => {
    const result = contract.createProposal(
      "NoAuth Proposal",
      "Proposal without authority",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_SET);
  });

  it("rejects invalid description length", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createProposal(
      "Valid Title",
      "Too short desc",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DESCRIPTION);
  });

  it("rejects invalid stake amount", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      999,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_STAKE);
  });

  it("rejects invalid duration", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      1000,
      719,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DURATION);
  });

  it("rejects invalid budget", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      1000,
      1440,
      499,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_BUDGET);
  });

  it("rejects invalid location", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      1000,
      1440,
      5000,
      "",
      "vegetables",
      50,
      "new-plot"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_LOCATION);
  });

  it("rejects invalid crop type", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      1000,
      1440,
      5000,
      "Downtown Area",
      "invalid",
      50,
      "new-plot"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CROP_TYPE);
  });

  it("rejects invalid voting threshold", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      101,
      "new-plot"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_VOTING_THRESHOLD);
  });

  it("rejects invalid category", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "invalid"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CATEGORY);
  });

  it("updates a proposal successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createProposal(
      "Old Title",
      "Old description for proposal",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    const result = contract.updateProposal(1, "New Title", "New description for proposal", 10000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const proposal = contract.getProposal(1);
    expect(proposal?.title).toBe("New Title");
    expect(proposal?.description).toBe("New description for proposal");
    expect(proposal?.budgetRequested).toBe(10000);
    const update = contract.state.proposalUpdates.get(1);
    expect(update?.updateTitle).toBe("New Title");
    expect(update?.updateDescription).toBe("New description for proposal");
    expect(update?.updateBudget).toBe(10000);
    expect(update?.updater).toBe("ST1TEST");
  });

  it("rejects update for non-existent proposal", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.updateProposal(99, "New Title", "New description", 10000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects update by non-creator", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    contract.caller = "ST3FAKE";
    const result = contract.updateProposal(1, "New Title", "New description", 10000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects update after expiration", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    contract.blockHeight = 1441;
    const result = contract.updateProposal(1, "New Title", "New description", 10000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PROPOSAL_EXPIRED);
  });

  it("sets proposal fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setProposalFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.proposalFee).toBe(1000);
    contract.createProposal(
      "Valid Title",
      "Valid description for proposal",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects proposal fee change without authority", () => {
    const result = contract.setProposalFee(1000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("returns correct proposal count", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createProposal(
      "Proposal1",
      "Description for proposal1",
      1000,
      1440,
      5000,
      "Area1",
      "vegetables",
      50,
      "new-plot"
    );
    contract.createProposal(
      "Proposal2",
      "Description for proposal2",
      2000,
      2880,
      10000,
      "Area2",
      "fruits",
      60,
      "expansion"
    );
    const result = contract.getProposalCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(3);
  });

  it("checks proposal existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createProposal(
      "Existing Proposal",
      "Valid description for proposal",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    const result = contract.checkProposalExistence("Existing Proposal");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkProposalExistence("NonExistent");
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("rejects proposal creation with max proposals exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxProposals = 1;
    contract.state.nextProposalId = 1;
    const result = contract.createProposal(
      "Max Exceeded",
      "Valid description for proposal",
      1000,
      1440,
      5000,
      "Downtown Area",
      "vegetables",
      50,
      "new-plot"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_PROPOSALS_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });
});