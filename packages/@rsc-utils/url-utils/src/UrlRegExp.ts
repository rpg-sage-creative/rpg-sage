import { anchorRegExp, globalizeRegExp } from "@rsc-utils/regexp-utils";
import { regex } from "regex";

/*
 Detection, not validation: fetch-time checks use parseUrl/resolveUrl (WHATWG-based).
 This regex targets url detection inside chat text, where anchoring and <> wrapping matter.
 Schemes are https? only: ftp/sftp were dropped 2026-12-05 (no consumer fetches them and the WHATWG side never allowed them);
 ws/wss and file are absent because Discord previews none of them.
*/

/** Flagged "i" like every fragment: interpolating a flag-less regex into an "i" parent wraps it in (?-i:…), and the lib misplaces that group's close past sibling alternations - silently case-folding what follows. */
const IPv4RegExp = regex("i")`
(
	(\g<octet>\.){3}\g<octet>
)

(?(DEFINE)
	(?<octet>
		# 250 - 255
		25[0-5]

		|

		(
			# 20x - 24x
			2[0-4]
			|

			# 1xx
			1\d
			|

			# xx
			[1-9]
			|
		)
		\d # trailing x for the above OR block
	)
)
`;

const IPv6RegExp = regex("i")`
(
	# full address
	(\g<hex>:){7}\g<hex>

	|
	# :: suffix
	(\g<hex>:){1,7}:
	|

	# :: prefix - the leading colon is outside the group so "::1" matches (":" then ":hex")
	:(:\g<hex>){1,7}
	|

	# compressed variations
	(\g<hex>:){1,6}:\g<hex>
	|
	(\g<hex>:){1,5}(:\g<hex>){1,2}
	|
	(\g<hex>:){1,4}(:\g<hex>){1,3}
	|
	(\g<hex>:){1,3}(:\g<hex>){1,4}
	|
	(\g<hex>:){1,2}(:\g<hex>){1,5}
	|
	\g<hex>:(:\g<hex>){1,6}

	|
	# embedded ipv4, compressed form (e.g., ::ffff:192.168.0.1)
	::(\g<hex>:){1,6}${IPv4RegExp}
	|

	# embedded ipv4, full form (e.g., 1:2:3:4:5:6:192.168.0.1)
	(\g<hex>:){1,6}${IPv4RegExp}
	|

	# the zero address
	::
)

(?(DEFINE)
	(?<hex> [0-9a-f]{1,4} ) # the parent "i" flag covers A-F
)
`;

export const HostRegExp = regex("i")`
(
	# localhost first - a literal check beats every other branch
	localhost

	|
	# ipv4
	${IPv4RegExp}

	|
	# bracketed ipv6, the only form that appears in real urls; vNext hosts and %25zone ids included
	\[(${IPv6RegExp}|v[0-9a-f][0-9a-f.]*)(%25[\w\-~.]+)?\]

	|
	# raw ipv6, kept for compat
	${IPv6RegExp}

	|

	# domain - the expensive walk, tried last

	# first sub can have - or underscore, but cannot end in one; each iteration consumes a letter so the quantifiers stay unambiguous
	([0-9a-z\u00a1-\uffff]([\-_]*[0-9a-z\u00a1-\uffff])*\.)

	# domain can have dashes and underscores, but cannot end in one
	([0-9a-z\u00a1-\uffff]([\-_]*[0-9a-z\u00a1-\uffff])*\.)*

	# alpha only tld
	([a-z\u00a1-\uffff]{2,})
)
`;

const PortRegExp = regex("i")`:
(
	# 65530 - 65535
	6553[0-5]

	|
	# 65500 - 65529
	655[0-2]\d

	|
	# 65000 - 65499
	65[0-4]\d{2}

	|
	# 60000 - 64999
	6[0-4]\d{3}

	|
	# 10000 - 59999
	[1-5]\d{4}

	|
	# 1 - 9999
	\d{1,4}
)

# the full digit run must be a valid port; overflow rejects instead of stranding digits after a valid prefix
(?![:\d])
`;

export const UrlRegExp = regex("i")`
	# ensure this doesn't start as part of another word
	\b

	# protocol
	https?://

	# auth
	(\S+(:\S*)?@)?

	# host - cheap literals first, the expensive domain walk last
	${HostRegExp}

	# port 1 - 65535
	(${PortRegExp})?

	# path - RFC 3986 pchar; trailing prose punctuation (",") is swallowed into the match, a documented trade-off
	(/[!\$&%~+\-\w'\(\)*+,;=:@.]*)*

	# querystring - pchar plus "/"
	(\?[!\$&%~+\-\w'\(\)*+,;=:@.\/]*)?

	# anchor - pchar plus "/" and "?"
	(\#[!\$&%~+\-\w'\(\)*+,;=:@.\/?]*)?
`;

/** A globalized clone of UrlRegExp. Beware lastIndex when using exec loops against a shared instance. */
export const UrlRegExpG = globalizeRegExp(UrlRegExp);

/** Requires the entire value to be a url. */
export const AnchoredUrlRegExp = anchorRegExp(UrlRegExp);
