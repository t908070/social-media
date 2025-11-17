/*
 * Test suite for logout
 */

const url = path => `http://localhost:3000${path}`;

describe('Validate Logout endpoint', () => {
    let cookie;

    beforeEach((done) => {
        // Register and login before each test
        let regUser = {username: 'logoutTest', password: '1234'};
        fetch(url('/register'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(regUser)
        }).then(() => {
            return fetch(url('/login'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(regUser)
            });
        }).then(res => {
            let setCookie = res.headers.get('set-cookie');
            if (setCookie) {
                cookie = setCookie.split(';')[0];
            }
            done();
        });
    });

    it('PUT /logout logs out user and removes session id', (done) => {
        fetch(url('/logout'), {
            method: 'PUT',
            headers: { 
                'Content-Type': 'application/json',
                'cookie': cookie
            }
        }).then(res => {
            if (res.status === 200) {
                return res.json().then(data => {
                    expect(data.message).toEqual('success');
                    
                    // Verify that cookie is cleared by trying to access protected endpoint
                    return fetch(url('/articles'), {
                        method: 'GET',
                        headers: { 
                            'Content-Type': 'application/json',
                            'cookie': cookie
                        }
                    });
                }).then(res => {
                    // Should get 401 Unauthorized after logout
                    expect(res.status).toBe(401);
                    done();
                }).catch(err => {
                    done.fail('Failed to verify logout: ' + err.message);
                });
            } else {
                done.fail('Expected status 200, got ' + res.status);
            }
        }).catch(err => {
            done.fail('Request failed: ' + err.message);
        });
    });
});

