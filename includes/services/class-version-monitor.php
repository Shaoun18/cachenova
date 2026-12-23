<?php

if ( ! defined( 'ABSPATH' ) ) exit;

/** Tells administrators when a newer stable WordPress release exists. Never updates anything. */
class RLCC_Version_Monitor {
	const OPTION = 'rlcc_wp_version_check';
	const URL    = 'https://api.wordpress.org/core/version-check/1.7/';

	public function register() {
		add_action( 'admin_notices', [ $this, 'maybe_show_notice' ] );
	}

	/** Cached for 24 hours after success, 1 hour after failure. */
	public function get_status() {
		$data = get_option( self::OPTION );
		$data = is_array( $data ) ? $data : [ 'latest' => '', 'checked' => 0, 'tried' => 0 ];
		$now  = time();
		if ( $now - (int) $data['checked'] < DAY_IN_SECONDS || $now - (int) $data['tried'] < HOUR_IN_SECONDS ) {
			return $data;
		}
		$data['tried'] = $now;
		$response      = wp_remote_get( self::URL, [ 'timeout' => 3, 'user-agent' => 'CacheNova/' . RLCC_PLUGIN_VERSION ] );
		if ( ! is_wp_error( $response ) && 200 === (int) wp_remote_retrieve_response_code( $response ) ) {
			$body   = json_decode( wp_remote_retrieve_body( $response ), true );
			$latest = $body['offers'][0]['current'] ?? '';
			if ( is_string( $latest ) && preg_match( '/^\d+\.\d+(\.\d+)?$/', $latest ) ) {
				$data['latest']  = $latest;
				$data['checked'] = $now;
			}
		}
		update_option( self::OPTION, $data, false );
		return $data;
	}

	public function maybe_show_notice() {
		$screen = get_current_screen();
		if ( ! $screen || 'settings_page_rlcc-settings' !== $screen->id || ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$status    = $this->get_status();
		$installed = get_bloginfo( 'version' );
		if ( ! $status['latest'] || ! version_compare( $installed, $status['latest'], '<' ) ) {
			return;
		}
		printf(
			'<div class="notice notice-info"><p>%s</p></div>',
			esc_html( sprintf(
				/* translators: 1: installed version, 2: latest version, 3: tested version, 4: date of last check */
				__( 'WordPress %2$s is available (you have %1$s). CacheNova is tested up to %3$s. Last checked: %4$s.', 'cachenova' ),
				$installed,
				$status['latest'],
				RLCC_TESTED_UP_TO,
				wp_date( get_option( 'date_format' ), $status['checked'] )
			) )
		);
	}
}
