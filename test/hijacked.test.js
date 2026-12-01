const { describe, it } = require('node:test');
const assert = require('node:assert');
var Hijacked = require('../lib/hijacked');

// Start tests
describe('stash-api', function() {
	describe('constructor', function() {
		it('should throw an excpetion when no module is specified', function() {
			assert.throws(function() {
				new Hijacked();
			}, { message: 'Module name is required.' });
		});

		it('should throw an excpetion when no replacement function is specified', function() {
			assert.throws(function() {
				new Hijacked('foobarbazShouldNotExist');
			}, { message: 'The replacement function is required.' });
		});

		it('should throw an excpetion when replacement is not a function', function() {
			assert.throws(function() {
				new Hijacked('foobarbazShouldNotExist', 'I am not a function, I am a free string!');
			}, { message: 'The replacement parameter must be a function.' });
		});

		it('should throw an excpetion when the specified module is not found', function() {
			assert.throws(function() {
				new Hijacked('foobarbazShouldNotExist', function() {});
			}, /Cannot find module 'foobarbazShouldNotExist'/);
		});

		function functionName(fun) {
			var ret = fun.toString();
			ret = ret.substr('function '.length);
			ret = ret.substr(0, ret.indexOf('('));
			return ret.trim();
		}

		it('should hijack the request module', function() {
			var hijackedRequest = new Hijacked('../test/request', function(url, options, callback) {
				callback.call(this, null, { statusCode: 200 }, 'Responded with success.');
			});

			assert.ok(hijackedRequest);
			assert.strictEqual(hijackedRequest.name, '../test/request');
			assert.strictEqual(typeof hijackedRequest.originalModule, 'function');
			assert.strictEqual(functionName(hijackedRequest.originalModule), 'request');
			assert.strictEqual(typeof hijackedRequest.restore, 'function');
			assert.strictEqual(hijackedRequest.isHijacked, true);

			var request = require('../test/request');
			return new Promise((resolve) => {
				request('url', {"options": "options go here"}, function(err, res, data) {
					assert.strictEqual(data, 'Responded with success.');

					// Restore and validate
					hijackedRequest.restore();
					assert.strictEqual(hijackedRequest.isHijacked, false);

					// Ensure we don't 'toggle' back to hijacked after we undo the hijacking.
					hijackedRequest.restore();
					assert.strictEqual(hijackedRequest.isHijacked, false);

					// Now check the original function to ensure it still works in the 'undone' state.
					request = require('../test/request');
					return request('http://www.google.com', function(err, res, data) {
						assert.strictEqual(res.statusCode, 200);
						resolve();
					});
				});
			});

		});

		it('should execute the real module, then the hijacked one, then the real one again.', function() {
			var request = require('../test/request');

			// Test the real module
			return request('http://www.google.com', function(err, res, data) {
				assert.strictEqual(res.statusCode, 200);

				// Hijack it
				var hijackedRequest = new Hijacked('../test/request', function(url, options, callback) {
					callback.call(this, null, { statusCode: 200 }, 'Responded with success.');
				});

				request = require('../test/request');
				return request('url', {"options": "options go here"}, function(err, res, data) {
					assert.strictEqual(data, 'Responded with success.');
					assert.strictEqual(res.statusCode, 200);

					hijackedRequest.restore();
					assert.strictEqual(hijackedRequest.isHijacked, false);

					// Now check the original function to ensure it still works in the 'undone' state.
					request = require('../test/request');
					return request('http://www.google.com', function(err, res, data) {
						assert.strictEqual(res.statusCode, 200);
					});

				});

			});
		});
	});
});
