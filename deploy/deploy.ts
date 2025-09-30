
import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  // Deploy FHELottery contract
  const deployedFHELottery = await deploy("FHELottery", {
    from: deployer,
    args: [deployer], // Pass deployer as owner
    log: true,
  });

  console.log(`FHELottery contract: `, deployedFHELottery.address);
};

export default func;
func.id = "deploy_fheLottery"; // id required to prevent reexecution
func.tags = ["FHELottery"];
