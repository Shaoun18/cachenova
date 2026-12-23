<?php

if ( ! defined( 'ABSPATH' ) ) exit;

/** Contract for optional CacheNova modules. */
interface RLCC_Module_Interface {
	public function is_enabled();
	public function register( $plugin );
}
