//SPDX-License-Identifier:MIT

pragma solidity ^0.8.24;
import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {SepoliaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

contract FHELottery is SepoliaConfig {
    error notOwner();

    euint32 private lotteryNumber;
    uint256 public latestRequestId;
    bool public isDecryptionPending;
    struct Player {
        address playerAddress;
        euint32 lot;
    }

    mapping(address => bool) hasPlayed;
    Player public s_player;
    address immutable private owner;

    mapping(uint32 => Player) public leaderBoard;
    mapping(address => euint32) playerSlot;
    uint32 public id;
    uint32 public totalPlayers;

    address[] public winners; // Changed to address array

    // EVENTS
    event lotteryPlayed(address indexed _player, uint32 indexed _id);
    event declaredWinners(address indexed _winner, uint32 lotteryNumber);

    constructor(address _owner) {
        owner = _owner;
    }

    modifier onlyOwner {
        if (msg.sender != owner) {
            revert notOwner();
        }
        _;
    }

    function setLotteryNumber(externalEuint32 _number, bytes calldata inputProof) external onlyOwner {
        lotteryNumber = FHE.fromExternal(_number, inputProof);
        FHE.allow(lotteryNumber, owner);
        FHE.allowThis(lotteryNumber);
    }

    function userLotteryNumber(externalEuint32 _number, bytes calldata inputProof) external {
        euint32 lotNumber = FHE.fromExternal(_number, inputProof);
        FHE.allowThis(lotNumber);

        require(!hasPlayed[msg.sender], "only play once");
        s_player = Player({playerAddress: msg.sender, lot: lotNumber});
        leaderBoard[id] = s_player;
        playerSlot[msg.sender] = lotNumber;
        emit lotteryPlayed(msg.sender, id);
        id++;
        totalPlayers++;
        hasPlayed[msg.sender] = true;
    }   




    function processWinner() external onlyOwner {

    require(!isDecryptionPending, 'decryption is pending');
    // Create array with lottery number + all player guesses

    bytes32[] memory ctsHandles = new bytes32[](totalPlayers + 1);
    
    // First element is the lottery number
    ctsHandles[0] = FHE.toBytes32(lotteryNumber);
    
    // Remaining elements are player guesses
    for (uint32 i = 0; i < totalPlayers; i++) {
        ctsHandles[i + 1] = FHE.toBytes32(leaderBoard[i].lot);
    }
    
    // Request decryption
    latestRequestId = FHE.requestDecryption(ctsHandles, this.onDecryption.selector);
    isDecryptionPending = true;
}

    function onDecryption(
    uint256 requestId,
    bytes memory cleartexts,
    bytes memory decryptionProof
) external onlyOwner returns ( address [] memory) {
    // Verify the decryption response authenticity
    require(requestId == latestRequestId, "request id does not match");
    
    // Check signatures - use decryptionProof directly as shown in the working example
    if (block.chainid == 11155111){
    FHE.checkSignatures(requestId, cleartexts, decryptionProof);
    } 
    // Decode the cleartexts bytes into actual uint256 values
    // The cleartexts contains ABI-encoded array of decrypted values
    uint256[] memory plaintexts = abi.decode(cleartexts, (uint256[]));
    
    require(plaintexts.length == totalPlayers + 1, "Invalid plaintexts length");
    
    // First plaintext is the lottery number
    uint32 clearLottery = uint32(plaintexts[0]);
    
    // Clear previous winners
    delete winners;
    
    // Compare each player's guess with the lottery number
    for (uint32 i = 0; i < totalPlayers; i++) {
        uint32 playerGuess = uint32(plaintexts[i + 1]);
        
        if (playerGuess == clearLottery) {
            address winner = leaderBoard[i].playerAddress;
            winners.push(winner);
            emit declaredWinners(winner, clearLottery);
        }
    }
    isDecryptionPending = false;
    return winners;
}
    function getUserLotteryNumber(address player) external view returns (euint32) {
        return playerSlot[player];
    }

    // Helper function to get winners count
    function getWinnersCount() external view returns (uint256) {
        return winners.length;
    }
}