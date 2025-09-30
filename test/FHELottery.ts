import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { FHELottery, FHELottery__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
    owner:HardhatEthersSigner;
    alice:HardhatEthersSigner;
    bob: HardhatEthersSigner;
    samuel:HardhatEthersSigner;
};

async function deployFixture (){
    let signers:Signers ;
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { owner: ethSigners[0], alice: ethSigners[1], bob: ethSigners[2], samuel: ethSigners[3] };
    const factory = (await ethers.getContractFactory('FHELottery')) as FHELottery__factory;
    const fheLotteryContract = await factory.deploy(signers.owner) as FHELottery;
    const fheLotteryContractAddress = await fheLotteryContract.getAddress();
    return {fheLotteryContract, fheLotteryContractAddress,signers}
}

//deployment
describe("FHELottery", function () {
  let signers: Signers;
  let fheLotteryContract: FHELottery;
  let fheLotteryContractAddress: string;
before( async ()=>{

    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { owner: ethSigners[0], alice: ethSigners[1], bob: ethSigners[2], samuel: ethSigners[3] };
})
  beforeEach(async () => {
    ({ fheLotteryContract, fheLotteryContractAddress } = await deployFixture());
  });

  it("should be deployed", async function () {
    console.log(`FHELottery has been deployed at address ${fheLotteryContractAddress}`);
    // Test the deployed address is valid
    expect(ethers.isAddress(fheLotteryContractAddress)).to.eq(true);
  });

it("should  set lottery number only by owner", async function(){
  const lotteryNumber = 56;
  const encryptedLotteryNumber = await fhevm.createEncryptedInput(fheLotteryContractAddress, signers.owner.address).add32(lotteryNumber).encrypt();
  const tx = await fheLotteryContract
      .connect(signers.owner)
      .setLotteryNumber(encryptedLotteryNumber.handles[0], encryptedLotteryNumber.inputProof);
    await tx.wait();

})

it('should allow anyone to place a guess', async function(){
  const lotteryNumber = 56;
  const encryptedLotteryNumber = await fhevm.createEncryptedInput(fheLotteryContractAddress, signers.bob.address).add32(lotteryNumber).encrypt();
  const tx = await fheLotteryContract
      .connect(signers.bob)
      .userLotteryNumber(encryptedLotteryNumber.handles[0], encryptedLotteryNumber.inputProof);
    await tx.wait();

})



it('should process winner and handle decryption callback', async function () {
    // Set lottery number
    const lotteryNumber = 42;
    const encryptedLotteryNumber = await fhevm.createEncryptedInput(fheLotteryContractAddress, signers.owner.address).add32(lotteryNumber).encrypt();
    await fheLotteryContract.connect(signers.owner).setLotteryNumber(encryptedLotteryNumber.handles[0], encryptedLotteryNumber.inputProof);

    // Players place guesses
    const guesses = [42, 7, 99];
    const signersArr = [signers.bob, signers.alice, signers.samuel];
    for (let i = 0; i < guesses.length; i++) {
      const encGuess = await fhevm.createEncryptedInput(fheLotteryContractAddress, signersArr[i].address).add32(guesses[i]).encrypt();
      await fheLotteryContract.connect(signersArr[i]).userLotteryNumber(encGuess.handles[0], encGuess.inputProof);
    }

    // Owner calls processWinner
    const tx = await fheLotteryContract.connect(signers.owner).processWinner();
    await tx.wait();
    const latestRequestId = await fheLotteryContract.latestRequestId();
    const totalPlayers = await fheLotteryContract.totalPlayers();

    // Simulate relayer callback: onDecryption
    // Compose plaintexts: [lotteryNumber, ...guesses]
    const plaintexts = [lotteryNumber, ...guesses];
    const cleartexts = ethers.AbiCoder.defaultAbiCoder().encode(['uint256[]'], [plaintexts]);
    const mockDecryptionProof = "0x";
  // Actually call onDecryption to update contract state
  await fheLotteryContract.onDecryption(latestRequestId, cleartexts, mockDecryptionProof);

  // isDecryptionPending should be false
  expect(await fheLotteryContract.isDecryptionPending()).to.be.false;
  // Check winners count from contract state
  const winnersCount = await fheLotteryContract.getWinnersCount();
  expect(winnersCount).to.equal(1);
  const winnerAddress = await fheLotteryContract.winners(0);
  expect(winnerAddress).to.equal(signers.bob.address);
  });

})
