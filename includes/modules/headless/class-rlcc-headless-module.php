<?php

if ( ! defined( 'ABSPATH' ) ) exit;

/** Foundation for the optional headless (Next.js) integration. Ships disabled and adds no behaviour. */
class RLCC_Headless_Module implements RLCC_Module_Interface {
	public function is_enabled() {
		return (bool) apply_filters( 'rlcc_headless_enabled', false );
	}

	public function register( $plugin ) {
		do_action( 'rlcc_headless_register', $plugin );
	}
}
