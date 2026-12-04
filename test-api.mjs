
const url =
    'https://api.souslab.site/v1/restaurants?state=CO&city=Denver&limit=5';

try {
    const response = await fetch(url, {
        headers: {
            'X-API-Key': process.env.SOUSLAB_API_KEY,
            Accept: 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status}`);
    }

    const result = await response.json();

    console.log('Restaurant list:');

    result.data.forEach((restaurant, index) => {
        console.log(`${index + 1}. ${restaurant.name}`);
    });
} catch (error) {
    console.error(error.message);
}
