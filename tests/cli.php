<?php
$_SERVER['HTTP_HOST'] = '127.0.0.1:8099';
$cmd = $argv[1]; $arg = ! empty( $argv[2] );
require getenv( 'WP' ) . '/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/plugin.php';
require_once ABSPATH . WPINC . '/class-phpass.php';
function plugin() { foreach ( $GLOBALS['wp_filter']['save_post']->callbacks as $c ) foreach ( $c as $f ) if ( is_array( $f['function'] ) && $f['function'][0] instanceof RLCC_Cache_Cleaner ) return $f['function'][0]; }
function setting( $k, $v ) { $s = plugin()->get_settings(); $s[ $k ] = $v; plugin()->update_settings_option( $s ); }
function t( $name, $cond ) { file_put_contents( '/tmp/cn-unit', ( $cond ? 1 : 0 ) . " $name\n", FILE_APPEND ); }
function rest( $method, $route, $params = [] ) { $r = new WP_REST_Request( $method, $route ); foreach ( $params as $k => $v ) $r->set_param( $k, $v ); return rest_do_request( $r ); }
switch ( $cmd ) {
case 'reset':
	@unlink( '/tmp/cn-unit' ); activate_plugin( 'cachenova/cachenova.php' ); setting( 'early_cache_enabled', false ); setting( 'cache_public', true );
	global $wp_rewrite; $wp_rewrite->set_permalink_structure( '/%postname%/' ); $wp_rewrite->flush_rules( false ); break;
case 'unit':
	$ns = '/rlcc/v1';
	t( 'version is 1.2.0', RLCC_PLUGIN_VERSION === '1.2.0' );
	$open = wp_insert_post( [ 'post_title' => 'Open ' . uniqid(), 'post_content' => 'hello', 'post_status' => 'publish' ] );
	$lock = wp_insert_post( [ 'post_title' => 'Lock ' . uniqid(), 'post_content' => 'TOPSECRET', 'post_status' => 'publish', 'post_password' => 'pw' ] );
	$h = new PasswordHash( 8, true );
	file_put_contents( '/tmp/cn-url', get_permalink( $open ) . "\n" ); file_put_contents( '/tmp/cn-lock', get_permalink( $lock ) . "\n" );
	file_put_contents( '/tmp/cn-cookie', 'wp-postpass_' . COOKIEHASH . '=' . rawurlencode( $h->HashPassword( 'pw' ) ) . "\n" );
	// auto clear behaviour
	$p = plugin(); remove_action( 'shutdown', [ $p, 'full_clear' ], 0 );
	wp_save_post_revision( $open ); wp_update_post( [ 'ID' => $open, 'post_status' => 'publish' ] );
	t( 'saving a post queues one clear', 0 === has_action( 'shutdown', [ $p, 'full_clear' ] ) );
	remove_action( 'shutdown', [ $p, 'full_clear' ], 0 );
	wp_insert_post( [ 'post_title' => 'd', 'post_status' => 'auto-draft' ] );
	t( 'auto-draft does not clear', false === has_action( 'shutdown', [ $p, 'full_clear' ] ) );
	set_transient( 'other_live', 'x', DAY_IN_SECONDS ); set_transient( 'other_dead', 'y', 1 ); sleep( 2 );
	$p->full_clear(); wp_cache_flush();
	t( 'regression: active transients survive auto clear', 'x' === get_transient( 'other_live' ) );
	t( 'expired transients removed', false === get_option( '_transient_other_dead' ) );
	set_transient( 'other_dead', 'y', 1 ); sleep( 2 ); $p->light_clear(); wp_cache_flush();
	t( 'regression: scheduled clear does not revive expired transients', false === get_transient( 'other_dead' ) );
	$p->full_clear( true ); wp_cache_flush();
	t( 'manual clear still removes all transients', false === get_transient( 'other_live' ) );
	// permissions and sanitizing
	wp_set_current_user( 0 );
	foreach ( [ [ 'GET', '/settings' ], [ 'POST', '/settings' ], [ 'POST', '/clear' ], [ 'POST', '/database/optimize' ], [ 'POST', '/object-cache/test' ] ] as $e ) {
		t( "security: guest blocked from $e[0] $e[1]", in_array( rest( $e[0], $ns . $e[1], [ 'interval_minutes' => 60, 'toast_enabled' => true ] )->get_status(), [ 401, 403 ], true ) );
	}
	wp_set_current_user( wp_insert_user( [ 'user_login' => 'sub' . uniqid(), 'user_pass' => 'x', 'role' => 'editor' ] ) );
	t( 'security: editor blocked from settings', 403 === rest( 'GET', "$ns/settings" )->get_status() );
	wp_set_current_user( 1 );
	t( 'admin can read settings', 200 === rest( 'GET', "$ns/settings" )->get_status() );
	$r = rest( 'POST', "$ns/settings", [ 'interval_minutes' => 60, 'toast_enabled' => true, 'cache_private' => 'false', 'object_cache_redis_host' => "<script>'\";x", 'object_cache_redis_port' => '99999999', 'object_cache_backend' => '<b>evil</b>' ] );
	$s = plugin()->get_settings();
	t( 'sanitizing: string "false" saved as off', 200 === $r->get_status() && ! $s['cache_private'] );
	t( 'sanitizing: hostile host/port/backend neutralised', ! preg_match( '/[<>\'";]/', $s['object_cache_redis_host'] . $s['object_cache_backend'] ) && $s['object_cache_redis_port'] <= 65535 );
	setting( 'cache_private', true );
	t( 'manual clear endpoint works', 200 === rest( 'POST', "$ns/clear" )->get_status() );
	t( 'database optimize endpoint works', 200 === rest( 'POST', "$ns/database/optimize", [ 'revisions' => true, 'expired_transients' => true ] )->get_status() );
	// version monitor
	$n = 0; $mock = function () use ( &$n ) { $n++; return [ 'response' => [ 'code' => 200 ], 'body' => '{"offers":[{"current":"9.9.1"}]}' ]; };
	add_filter( 'pre_http_request', $mock ); delete_option( 'rlcc_wp_version_check' ); $m = new RLCC_Version_Monitor();
	t( 'version check parses response', '9.9.1' === $m->get_status()['latest'] ); $m->get_status();
	t( 'version check is cached (1 request)', 1 === $n );
	remove_filter( 'pre_http_request', $mock ); delete_option( 'rlcc_wp_version_check' );
	add_filter( 'pre_http_request', function () { return new WP_Error( 'down', 'down' ); } );
	t( 'version check fails safely', '' === $m->get_status()['latest'] ); delete_option( 'rlcc_wp_version_check' );
	t( 'headless module off by default', ! ( new RLCC_Headless_Module() )->is_enabled() );
	// upgrade from 1.1.0
	$d = WP_CONTENT_DIR . '/cache/rlcc-object-cache'; wp_mkdir_p( $d ); file_put_contents( "$d/store.cache", 'old' );
	setting( 'scheduled_interval', 'daily' ); update_option( 'rlcc_installed_version', '1.1.0' ); plugin()->check_for_upgrade();
	t( 'upgrade deletes the old exposed cache file', ! is_file( "$d/store.cache" ) );
	t( 'upgrade keeps user settings', 'daily' === plugin()->get_settings()['scheduled_interval'] && '1.2.0' === get_option( 'rlcc_installed_version' ) );
	break;
case 'early': wp_set_current_user( 1 ); setting( 'early_cache_enabled', $arg ); $r = plugin()->drop_in; $r->apply_early_cache_settings( $arg ); break;
case 'object': setting( 'cache_object', $arg ); plugin()->drop_in->apply_object_cache_settings( $arg, 'file', null, null, null, null ); if ( $arg ) wp_cache_set( 'cn_probe', 'kept', 'cn' ); break;
case 'persist': wp_cache_set( 'cn_probe', 'kept', 'cn' ); break;
case 'read': echo 'kept' === wp_cache_get( 'cn_probe', 'cn' ) ? 1 : 0; break;
case 'cache': setting( 'cache_public', $arg ); plugin()->full_clear( true ); break;
case 'deactivate': deactivate_plugins( 'cachenova/cachenova.php' ); break;
case 'activate': activate_plugin( 'cachenova/cachenova.php' ); break;
case 'uninstall': setting( 'delete_data_on_uninstall', true ); deactivate_plugins( 'cachenova/cachenova.php' ); define( 'WP_UNINSTALL_PLUGIN', true ); include WP_PLUGIN_DIR . '/cachenova/uninstall.php'; break;
case 'gone': echo false === get_option( 'rlcc_settings' ) ? 1 : 0; break;
}
