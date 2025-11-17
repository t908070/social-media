/*
 * Test suite for headline endpoints
 */

const url = path => `http://localhost:3000${path}`;

describe('Validate Headline endpoints', () => {
    let cookie;
    let testUser = {username: 'headlineTest', password: '1234'};

    beforeAll((done) => {
        // Register and login before all tests
        fetch(url('/register'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(testUser)
        }).then(() => {
            return fetch(url('/login'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(testUser)
            });
        }).then(res => {
            let setCookie = res.headers.get('set-cookie');
            if (setCookie) {
                cookie = setCookie.split(';')[0];
            }
            done();
        });
    });

    it('GET /headline returns headline for logged in user', (done) => {
        fetch(url('/headline'), {
            method: 'GET',
            headers: { 
                'Content-Type': 'application/json',
                'cookie': cookie
            }
        }).then(res => {
            if (res.status === 200) {
                return res.json().then(data => {
                    expect(data).toBeDefined();
                    expect(data.username).toBeDefined();
                    expect(data.headline).toBeDefined();
                    done();
                }).catch(err => {
                    done.fail('Failed to parse JSON: ' + err.message);
                });
            } else {
                done.fail('Expected status 200, got ' + res.status);
            }
        }).catch(err => {
            done.fail('Request failed: ' + err.message);
        });
    });

    it('GET /headline/:user returns headline for specified user', (done) => {
        fetch(url('/headline/' + testUser.username), {
            method: 'GET',
            headers: { 
                'Content-Type': 'application/json',
                'cookie': cookie
            }
        }).then(res => {
            if (res.status === 200) {
                return res.json().then(data => {
                    expect(data).toBeDefined();
                    expect(data.username).toEqual(testUser.username);
                    expect(data.headline).toBeDefined();
                    done();
                }).catch(err => {
                    done.fail('Failed to parse JSON: ' + err.message);
                });
            } else {
                done.fail('Expected status 200, got ' + res.status);
            }
        }).catch(err => {
            done.fail('Request failed: ' + err.message);
        });
    });

    it('PUT /headline updates the headline message', (done) => {
        const newHeadline = 'This is my new headline!';
        fetch(url('/headline'), {
            method: 'PUT',
            headers: { 
                'Content-Type': 'application/json',
                'cookie': cookie
            },
            body: JSON.stringify({ headline: newHeadline })
        }).then(res => {
            if (res.status === 200) {
                return res.json().then(data => {
                    expect(data).toBeDefined();
                    expect(data.username).toEqual(testUser.username);
                    expect(data.headline).toEqual(newHeadline);
                    
                    // Verify the update by getting the headline again
                    return fetch(url('/headline'), {
                        method: 'GET',
                        headers: { 
                            'Content-Type': 'application/json',
                            'cookie': cookie
                        }
                    });
                }).then(res => {
                    if (res.status === 200) {
                        return res.json().then(data => {
                            expect(data.headline).toEqual(newHeadline);
                            done();
                        });
                    } else {
                        done.fail('Failed to verify headline update, status: ' + res.status);
                    }
                });
            } else {
                done.fail('Expected status 200, got ' + res.status);
            }
        }).catch(err => {
            done.fail('Request failed: ' + err.message);
        });
    });
});

