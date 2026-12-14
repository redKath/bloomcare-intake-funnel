<?php
/**
 * Plugin Name: BloomCare Funnel Bridge
 * Description: Connects WordPress SEO landing pages to the external Node.js/Vercel intake & Stripe Checkout funnel with UTM pass-through.
 * Version: 1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Build the external funnel URL while forwarding safe campaign attribution params from the current WordPress request.
 */
function bloomcare_build_funnel_url( string $base_url, string $plan ): string {
	$clean_base = rtrim( esc_url_raw( $base_url ), '/' );
	$params     = array();

	if ( '' !== $plan ) {
		$params['plan'] = sanitize_key( $plan );
	}

	$allowed_utms = array( 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref' );
	foreach ( $allowed_utms as $key ) {
		if ( isset( $_GET[ $key ] ) && is_string( $_GET[ $key ] ) ) {
			$value = sanitize_text_field( wp_unslash( $_GET[ $key ] ) );
			if ( '' !== $value ) {
				$params[ $key ] = substr( $value, 0, 100 );
			}
		}
	}

	if ( ! isset( $params['utm_source'] ) ) {
		$params['utm_source'] = 'wordpress';
	}

	return add_query_arg( $params, $clean_base . '/intake' );
}

/**
 * Shortcode: [bloomcare_intake_cta plan="pantropiko-care" label="Start Online Intake" base_url="https://your-app.vercel.app"]
 */
function bloomcare_intake_cta_shortcode( array $atts ): string {
	$atts = shortcode_atts(
		array(
			'base_url' => defined( 'BLOOMCARE_FUNNEL_URL' ) ? BLOOMCARE_FUNNEL_URL : 'https://your-app.vercel.app',
			'plan'     => 'pantropiko-care',
			'label'    => 'Start Online Intake',
			'class'    => 'bloomcare-intake-btn',
		),
		$atts,
		'bloomcare_intake_cta'
	);

	$url = bloomcare_build_funnel_url( (string) $atts['base_url'], (string) $atts['plan'] );

	return sprintf(
		'<a href="%s" class="%s" rel="noopener">%s</a>',
		esc_url( $url ),
		esc_attr( (string) $atts['class'] ),
		esc_html( (string) $atts['label'] )
	);
}
add_shortcode( 'bloomcare_intake_cta', 'bloomcare_intake_cta_shortcode' );

/**
 * Shortcode: [bloomcare_intake_embed plan="tala-express" base_url="https://your-app.vercel.app" height="820"]
 */
function bloomcare_intake_embed_shortcode( array $atts ): string {
	$atts = shortcode_atts(
		array(
			'base_url' => defined( 'BLOOMCARE_FUNNEL_URL' ) ? BLOOMCARE_FUNNEL_URL : 'https://your-app.vercel.app',
			'plan'     => 'tala-express',
			'height'   => '820',
		),
		$atts,
		'bloomcare_intake_embed'
	);

	$url    = bloomcare_build_funnel_url( (string) $atts['base_url'], (string) $atts['plan'] );
	$height = max( 500, min( 1600, absint( $atts['height'] ) ) );

	return sprintf(
		'<iframe src="%s" title="Online Patient Intake" loading="lazy" style="width:100%%;min-height:%dpx;border:0;border-radius:12px;" allow="payment"></iframe>',
		esc_url( $url ),
		$height
	);
}
add_shortcode( 'bloomcare_intake_embed', 'bloomcare_intake_embed_shortcode' );
