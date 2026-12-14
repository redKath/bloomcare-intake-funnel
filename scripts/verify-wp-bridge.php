<?php
declare(strict_types=1);

define( 'ABSPATH', __DIR__ );

function add_shortcode( string $tag, callable $callback ): void {}
function shortcode_atts( array $pairs, array $atts, string $shortcode = '' ): array {
	return array_merge( $pairs, array_intersect_key( $atts, $pairs ) );
}
function esc_url_raw( string $url ): string {
	return filter_var( $url, FILTER_SANITIZE_URL ) ?: '';
}
function esc_url( string $url ): string {
	return htmlspecialchars( $url, ENT_QUOTES, 'UTF-8' );
}
function esc_attr( string $text ): string {
	return htmlspecialchars( $text, ENT_QUOTES, 'UTF-8' );
}
function esc_html( string $text ): string {
	return htmlspecialchars( $text, ENT_QUOTES, 'UTF-8' );
}
function sanitize_key( string $key ): string {
	return preg_replace( '/[^a-z0-9_\-]/', '', strtolower( $key ) ) ?? '';
}
function sanitize_text_field( string $str ): string {
	return trim( strip_tags( $str ) );
}
function wp_unslash( string $value ): string {
	return stripslashes( $value );
}
function absint( mixed $value ): int {
	return abs( (int) $value );
}
function add_query_arg( array $args, string $url ): string {
	return $url . '?' . http_build_query( $args );
}

require_once __DIR__ . '/../wp-embed/bloomcare-funnel.php';

$_GET = array(
	'utm_source'   => 'google',
	'utm_campaign' => 'telehealth_q4',
	'ignored_key'  => 'drop_me',
);

$url = bloomcare_build_funnel_url( 'https://bloomcare.vercel.app/', 'Pantropiko-Care!' );
if ( strpos( $url, 'plan=pantropiko-care' ) === false || strpos( $url, 'utm_source=google' ) === false ) {
	fwrite( STDERR, "Unexpected funnel URL: {$url}\n" );
	exit( 1 );
}
if ( strpos( $url, 'ignored_key' ) !== false ) {
	fwrite( STDERR, "Non-allowlisted query param leaked into URL: {$url}\n" );
	exit( 1 );
}

$cta = bloomcare_intake_cta_shortcode(
	array(
		'base_url' => 'https://bloomcare.vercel.app',
		'plan'     => 'tala-express',
		'label'    => 'Book <Now>',
	)
);
if ( strpos( $cta, 'Book &lt;Now&gt;' ) === false || strpos( $cta, 'rel="noopener"' ) === false ) {
	fwrite( STDERR, "CTA escaping failed: {$cta}\n" );
	exit( 1 );
}

$embed = bloomcare_intake_embed_shortcode(
	array(
		'base_url' => 'https://bloomcare.vercel.app',
		'height'   => '99999',
	)
);
if ( strpos( $embed, 'min-height:1600px' ) === false ) {
	fwrite( STDERR, "Embed height clamping failed: {$embed}\n" );
	exit( 1 );
}

echo json_encode(
	array(
		'ok'      => true,
		'checked' => array( 'utm-allowlist', 'plan-sanitize', 'cta-escape', 'iframe-height-clamp' ),
	)
) . PHP_EOL;
