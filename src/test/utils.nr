use dep::aztec::{
    protocol_types::address::AztecAddress, test::helpers::test_environment::TestEnvironment,
};

use crate::PrivacyVault;

pub unconstrained fn setup() -> (TestEnvironment, AztecAddress, AztecAddress) {
    let mut env = TestEnvironment::new();

    let admin = env.create_light_account();
    let relayer = env.create_light_account();
    let token_address = env.create_light_account();

    let initializer_call_interface = PrivacyVault::interface().constructor(admin, relayer, token_address);
    let vault_contract_address =
        env.deploy("PrivacyVault").with_public_initializer(admin, initializer_call_interface);

    (env, vault_contract_address, admin)
}